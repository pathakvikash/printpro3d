'use client';

// Print-like preview kit: FDM material presets with layer-line shading, studio light, a draggable turntable stage
// and the Solid / Mesh / Layers + print-bed toggles. Procedural only: no HDRI or texture downloads.
// All geometry here is millimetres, Z up, the part standing on z = 0.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, Line, OrbitControls } from '@react-three/drei';
import { toCreasedNormals } from 'three-stdlib';
import SafeCanvas from './WebGLCanvas';
import { PLATE_GAP } from '@/lib/assembly';
import { BED_MM, type MaterialKey } from '@/lib/quote';
import type { LightKey } from '@/lib/lights';

export const TRUE_LAYER_MM = 0.2; // assumed layer height until the owner confirms (see blueprint WP2 LAYER_MM)
const CARD_EXAGGERATION = 3; // layer lines drawn this much larger on small cards so they show

type Preset = { color: string; rough: number; clearcoat: number; opacity: number };
export const PRESETS: Record<MaterialKey, Preset> = {
  PLA: { color: '#bfb49c', rough: 0.78, clearcoat: 0, opacity: 1 }, // matte
  PETG: { color: '#3f86ad', rough: 0.25, clearcoat: 0.6, opacity: 0.9 }, // glossy, slightly translucent
  ABS: { color: '#4a4f57', rough: 0.5, clearcoat: 0.1, opacity: 1 }, // satin
  TPU: { color: '#c2553f', rough: 0.92, clearcoat: 0, opacity: 1 }, // dull
};

/** Overlay on the stage background while a model loads: a thin indeterminate bar and a label (static under reduced motion). */
export function StageLoading({ reduce, text }: { reduce: boolean; text?: string }) {
  return (
    <div role="status" className={`absolute inset-0 flex flex-col items-center justify-center gap-3 ${STAGE_BG}`}>
      <style>{'@keyframes stageload{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}'}</style>
      {!text && <div className="h-0.5 w-2/5 overflow-hidden rounded bg-gray-400/30">
        <div className="h-full w-2/5 bg-indigo-500" style={reduce ? { width: '100%' } : { animation: 'stageload 1.2s ease-in-out infinite' }} />
      </div>}
      <span className="text-xs text-gray-600 dark:text-gray-300">{text ?? 'Loading 3D model…'}</span>
    </div>
  );
}

export type View = 'solid' | 'mesh' | 'layers';
type Ctx = { material: MaterialKey; layerMm: number; view: View; clipZ: number; tint?: string };

/** Stage background: follows the site theme, flat with a faint vignette. Shared with the loading overlay. */
export const STAGE_BG = 'bg-[radial-gradient(110%_110%_at_50%_45%,#f4f3ef,#e6e4de)] dark:bg-[radial-gradient(110%_110%_at_50%_45%,#1c1f26,#14161b)]';
export const StageCtx = createContext<Ctx>({ material: 'PETG', layerMm: TRUE_LAYER_MM * CARD_EXAGGERATION, view: 'solid', clipZ: 1e4 });

/** Tracks the html `dark` class (set by the theme toggle). */
export function useDark() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const el = document.documentElement;
    const sync = () => setDark(el.classList.contains('dark'));
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(el, { attributes: true, attributeFilter: ['class'] });
    return () => mo.disconnect();
  }, []);
  return dark;
}

export function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduce(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return reduce;
}

/** Position-only, centred on X/Y, resting on z = 0, with smooth curves and crisp edges (30 degree crease). */
export function prepGeometry(src: THREE.BufferGeometry): THREE.BufferGeometry {
  let g = src.index ? src.toNonIndexed() : src.clone();
  for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
  g.computeBoundingBox();
  const b = g.boundingBox!;
  g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -b.min.z);
  g = toCreasedNormals(g, (30 * Math.PI) / 180);
  g.computeBoundingBox();
  return g;
}

/** One mesh with the print material. Settings come from the surrounding PrintStage unless given; `color` overrides the preset colour. */
export function PrintMesh({ geometry, color, ...over }: { geometry: THREE.BufferGeometry; color?: string } & Partial<Ctx>) {
  const c = { ...useContext(StageCtx), ...over };
  const uniforms = useMemo(() => ({ uPitch: { value: 1 }, uAmp: { value: 0.45 } }), []);
  uniforms.uPitch.value = c.layerMm;
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e4), []);
  plane.constant = c.clipZ; // set in render like uPitch: the prop change below invalidates, so frameloop="demand" redraws too
  const p = PRESETS[c.material];
  const onBeforeCompile = (sh: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }) => {
    sh.uniforms.uPitch = uniforms.uPitch;
    sh.uniforms.uAmp = uniforms.uAmp;
    // layer lines every uPitch mm of world height (the turntable turns the camera, so world z is the build axis)
    sh.vertexShader = 'varying float vLZ;varying vec3 vLD;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvLZ=(modelMatrix*vec4(transformed,1.)).z;vLD=normalize((viewMatrix*vec4(0.,0.,1.,0.)).xyz);',
    );
    sh.fragmentShader = 'varying float vLZ;varying vec3 vLD;uniform float uPitch;uniform float uAmp;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat lw=vLZ/uPitch*6.2831853;float lf=clamp(1.6-fwidth(lw)/2.2,0.,1.);diffuseColor.rgb*=1.-.16*lf*(.5+.5*cos(lw));')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+vLD*sin(lw)*uAmp*lf*(1.-abs(dot(normal,vLD))));');
  };
  return (
    <mesh geometry={geometry}>
      <meshPhysicalMaterial
        key={`${c.material}-${c.view}`} // side and wireframe change the shader program: a new material, not a stale one
        color={c.view === 'mesh' ? '#94a3b8' : color ?? c.tint ?? p.color}
        roughness={p.rough}
        clearcoat={p.clearcoat}
        clearcoatRoughness={0.3}
        opacity={c.view === 'mesh' ? 1 : p.opacity}
        transparent={c.view !== 'mesh' && p.opacity < 1}
        wireframe={c.view === 'mesh'}
        side={c.view === 'layers' ? THREE.DoubleSide : THREE.FrontSide}
        clippingPlanes={[plane]}
        onBeforeCompile={onBeforeCompile}
      />
    </mesh>
  );
}

export type { LightKey };
// ambient level, environment level, and the light panels (intensity, position, scale, colour) per preset
const LIGHT_SETS: Record<LightKey, { amb: number; env: number; panels: [number, [number, number, number], [number, number], string][] }> = {
  studio: { amb: 0.2, env: 1, panels: [[3, [0, 0, 9], [12, 12], '#ffffff'], [3, [-9, -4, 4], [8, 10], '#ffffff'], [2, [9, -3, 2], [5, 9], '#dfe6ff'], [1.5, [0, 9, 1], [14, 3], '#fff1dc']] },
  daylight: { amb: 0.35, env: 1.1, panels: [[5, [0, 0, 10], [16, 16], '#fff4de'], [1.5, [-9, -4, 3], [10, 10], '#cfe2ff'], [1, [9, 3, 2], [8, 8], '#ffffff']] },
  dramatic: { amb: 0.04, env: 1, panels: [[7, [9, -6, 4], [4, 12], '#ffe9cf'], [1.2, [-9, 5, 2], [3, 10], '#8fb2ff']] },
  flat: { amb: 0.6, env: 0.6, panels: [[1.6, [0, 0, 9], [14, 14], '#ffffff'], [1.4, [-9, -4, 3], [10, 10], '#ffffff'], [1.4, [9, 4, 3], [10, 10], '#ffffff'], [1.2, [0, 9, 1], [14, 4], '#ffffff']] },
};

/** Light box built from Lightformers (rendered once, no HDRI). Z-up. `light` picks the preset; studio is the default look. */
export function StudioLight({ dark, light = 'studio' }: { dark: boolean; light?: LightKey }) {
  const L = LIGHT_SETS[light];
  return (
    <>
      <ambientLight intensity={dark ? L.amb * 0.6 : L.amb} />
      <Environment key={light} resolution={256} environmentIntensity={dark ? L.env * 0.7 : L.env}>
        <color attach="background" args={['#555960']} />
        {L.panels.map(([intensity, position, [w, h], color], i) => <Lightformer key={i} form="rect" intensity={intensity} position={position} scale={[w, h, 1]} color={color} />)}
      </Environment>
    </>
  );
}

/** Soft ground shadow from a light straight above. drei ContactShadows assumes a Y-up world: its blur pass draws an XZ plane, so in this Z-up scene it wipes the shadow to nothing. */
function GroundShadow({ r, z, dark, coarse }: { r: number; z: number; dark: boolean; coarse: boolean }) {
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const light = useRef<THREE.DirectionalLight>(null);
  useLayoutEffect(() => { light.current?.shadow.camera.updateProjectionMatrix(); invalidate(); }, [r, z, invalidate]); // three never recomputes the shadow projection on its own
  // parts arrive asynchronously from many components: mark every mesh as a caster. ponytail: per-frame traverse, fine at kit size (~100 meshes)
  useFrame(() => scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !o.userData.ground) m.castShadow = !(m.material as { isLineMaterial?: boolean }).isLineMaterial && (m.material as THREE.Material).opacity > 0.7; })); // smoke props (0.55) cast no shadow; PETG (0.9) does
  const s = r * 1.3, map = 512; // low-res map + wide PCF radius = soft edge, cheap enough for phones
  return (
    <>
      <directionalLight ref={light} castShadow intensity={0} position={[r * 0.12, -r * 0.2, z + r * 4]} shadow-mapSize={[map, map]} shadow-radius={coarse ? 6 : 9} shadow-bias={-0.0004}
        shadow-camera-left={-s} shadow-camera-right={s} shadow-camera-top={s} shadow-camera-bottom={-s} shadow-camera-near={r * 0.5} shadow-camera-far={r * 6} />
      <mesh receiveShadow position={[0, 0, z + 0.02]} userData={{ ground: true }} renderOrder={-1}>
        <planeGeometry args={[s * 2.4, s * 2.4]} />
        <shadowMaterial transparent opacity={dark ? 0.55 : 0.32} depthWrite={false} />
      </mesh>
    </>
  );
}

/** The 220 mm printer bed with a 10 mm grid. */
function Bed({ dark, x = 0 }: { dark: boolean; x?: number }) {
  const grid = useMemo(() => {
    const g = new THREE.GridHelper(BED_MM.x, BED_MM.x / 10, 0x7f8794, 0x7f8794);
    g.rotation.x = Math.PI / 2;
    g.position.z = 0.02;
    const m = g.material as THREE.LineBasicMaterial;
    m.transparent = true;
    m.opacity = dark ? 0.35 : 0.5;
    return g;
  }, [dark]);
  useEffect(() => () => { grid.geometry.dispose(); (grid.material as THREE.Material).dispose(); }, [grid]); // primitives are not auto-disposed
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, 0, -0.03]}>
        <planeGeometry args={[BED_MM.x, BED_MM.y]} />
        <meshBasicMaterial color={dark ? '#0b0d11' : '#c9c6bd'} transparent opacity={0.55} />
      </mesh>
      <primitive object={grid} />
    </group>
  );
}

const FOV = 30;
const HOME_DIR = (() => { const az = (35 * Math.PI) / 180, el = (30 * Math.PI) / 180; return new THREE.Vector3(Math.sin(az) * Math.cos(el), -Math.cos(az) * Math.cos(el), Math.sin(el)); })(); // front is -Y

/** Camera distance that fits the bounding sphere (radius r) into ~72% of the shorter viewport side. */
export function fitDistance(r: number, aspect: number, fov = FOV) {
  const v = (fov * Math.PI) / 180, h = 2 * Math.atan(Math.tan(v / 2) * aspect);
  return r / Math.sin(Math.min(v, h) / 2) / 0.72;
}

/** Moves the camera along its current direction to `dist`: instantly the first time, then eased (instant under reduced motion). */
function FitCamera({ dist, target, home, instant, resetKey = 0 }: { dist: number; target: THREE.Vector3; home: THREE.Vector3; instant: boolean; resetKey?: number }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as { update?: () => void; target?: THREE.Vector3 } | null;
  const invalidate = useThree((s) => s.invalidate); // frameloop="demand": a camera move alone does not redraw
  const first = useRef(true);
  const live = useRef({ dist, target, home });
  useLayoutEffect(() => { live.current = { dist, target, home }; }); // read at reset time so a later resize never re-triggers the reset
  useEffect(() => {
    const dir = camera.position.clone().sub(target).normalize();
    const r0 = camera.position.distanceTo(target);
    const t0 = performance.now();
    const ms = first.current || instant ? 0 : 400;
    first.current = false;
    let raf = 0;
    const step = (now: number) => {
      const k = ms ? Math.min(1, (now - t0) / ms) : 1;
      const e = 1 - Math.pow(1 - k, 3);
      camera.position.copy(target).addScaledVector(dir, r0 + (dist - r0) * e);
      controls?.update?.();
      invalidate();
      if (k < 1) raf = requestAnimationFrame(step);
    };
    step(t0);
    return () => cancelAnimationFrame(raf);
  }, [dist, camera, controls, target, invalidate, instant]);
  // camera reset: back to the opening view and centre (undoes pan, zoom and orbit)
  useEffect(() => {
    if (!resetKey) return;
    const { dist: d, target: t, home: h } = live.current;
    camera.position.copy(t).addScaledVector(h.clone().sub(t).normalize(), d);
    controls?.target?.copy(t);
    controls?.update?.();
    invalidate();
  }, [resetKey, camera, controls, invalidate]);
  return null;
}

const VIEWS = {
  front: [0, -1, 0.001], side: [1, 0, 0.001], top: [0, -0.001, 1], bottom: [0, -0.001, -1], // not exactly on the up axis: OrbitControls degenerates there
} as const;
export type ViewDir = keyof typeof VIEWS | 'reset';

/** Eased camera move to a named view (instant under reduced motion). cmd.n changes on each click so the same view can be re-picked. */
function ViewRig({ cmd, target, home, dist, instant }: { cmd: { dir: ViewDir; n: number } | null; target: THREE.Vector3; home: THREE.Vector3; dist: number; instant: boolean }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as { update?: () => void; target?: THREE.Vector3 } | null;
  const invalidate = useThree((s) => s.invalidate);
  const live = useRef({ dist, target, home });
  useLayoutEffect(() => { live.current = { dist, target, home }; });
  useEffect(() => {
    if (!cmd) return;
    const { dist, target, home } = live.current;
    const to = new THREE.Vector3(...(cmd.dir === 'reset' ? home.clone().sub(target).toArray() : VIEWS[cmd.dir])).normalize();
    const from = camera.position.clone().sub(target);
    const r0 = from.length();
    from.normalize();
    controls?.target?.copy(target);
    const t0 = performance.now();
    const ms = instant ? 0 : 450;
    let raf = 0;
    const step = (now: number) => {
      const k = ms ? Math.min(1, (now - t0) / ms) : 1;
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      camera.position.copy(target).addScaledVector(from.clone().lerp(to, e).normalize(), r0 + (dist - r0) * e);
      controls?.update?.();
      invalidate();
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [cmd, camera, controls, instant, invalidate]);
  return null;
}

/** Fits the camera to the bounding sphere for the current canvas aspect, handles the view buttons, and hands the fit distance to the controls. */
function Rig({ r, bed, cmd, target, home, instant, resetKey, children }: { r: number; bed: boolean; cmd: { dir: ViewDir; n: number } | null; target: THREE.Vector3; home: THREE.Vector3; instant: boolean; resetKey?: number; children: (dist: number) => ReactNode }) {
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const fit = fitDistance(r, aspect);
  const dist = bed ? Math.max(fit, 380) : fit;
  return (
    <>
      <FitCamera dist={dist} target={target} home={home} instant={instant} resetKey={resetKey} />
      <ViewRig cmd={cmd} target={target} home={home} dist={dist} instant={instant} />
      {children(dist)}
    </>
  );
}

/** Hides the bed / shadow once the camera is under the bed plane so they never hide the model from below. */
function HideUnderBed({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ camera }) => { if (ref.current) ref.current.visible = camera.position.z > 0; });
  return <group ref={ref}>{children}</group>;
}

/** The part's overall bounding box (X red, Y green, Z blue) so the size is visible on the model itself. */
function DimBox({ size }: { size: { x: number; y: number; z: number } }) {
  const lines = useMemo(() => {
    const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z));
    return e;
  }, [size.x, size.y, size.z]);
  useEffect(() => () => lines.dispose(), [lines]);
  const axis = (a: 'x' | 'y' | 'z', color: string) => {
    // one bright edge per axis, along the box's bottom-front corner, in the same units as the model (mm)
    const p: Record<typeof a, [[number, number, number], [number, number, number]]> = {
      x: [[-size.x / 2, -size.y / 2, 0], [size.x / 2, -size.y / 2, 0]],
      y: [[size.x / 2, -size.y / 2, 0], [size.x / 2, size.y / 2, 0]],
      z: [[size.x / 2, size.y / 2, 0], [size.x / 2, size.y / 2, size.z]],
    };
    return <Line key={a} points={p[a]} color={color} lineWidth={2.5} />;
  };
  return (
    <>
      <lineSegments geometry={lines} position={[0, 0, size.z / 2]}>
        <lineBasicMaterial color="#818cf8" transparent opacity={0.6} />
      </lineSegments>
      {axis('x', '#ef4444')}{axis('y', '#22c55e')}{axis('z', '#3b82f6')}
    </>
  );
}

const seg = (on: boolean) =>
  `min-h-10 whitespace-nowrap px-2.5 py-1 text-xs font-medium border-r border-gray-300 dark:border-gray-600 last:border-r-0 ${on ? 'bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900' : 'text-gray-700 dark:text-gray-200'}`;

/** Extras the /playground page turns on; every field is optional and the default is the old behaviour. */
export type StageOptions = { pan?: boolean; light?: LightKey; resetKey?: number; dims?: boolean; autoRotate?: boolean; bed?: boolean /* start with the bed drawn */; plates?: number /* beds side by side (kit print plates) */; reference?: boolean /* a bought part's reference model: no print-material badge, layers or bed */ };

/** Draggable turntable with studio light. `interactive` adds zoom and the Solid / Mesh / Layers + bed controls. */
export function PrintStage({ size, material = 'PETG', interactive = false, reduceMotion, stage = {}, children }: {
  size: { x: number; y: number; z: number; z0?: number }; // z0: lowest point if some of the model hangs below the floor
  material?: MaterialKey;
  interactive?: boolean;
  reduceMotion: boolean;
  stage?: StageOptions;
  children: ReactNode;
}) {
  const dark = useDark();
  const [view, setView] = useState<View>('solid');
  const [bed, setBed] = useState(!!stage.bed);
  const layerMm = interactive ? TRUE_LAYER_MM : TRUE_LAYER_MM * CARD_EXAGGERATION;
  const total = Math.max(1, Math.round(size.z / TRUE_LAYER_MM));
  const [picked, setLayer] = useState<number | null>(null); // null = top layer, so a taller part is not left clipped
  const layer = Math.min(picked ?? total, total);
  const z0 = size.z0 ?? 0;
  const r = Math.hypot(size.x, size.y, size.z - z0) / 2; // bounding sphere
  const target = useMemo(() => new THREE.Vector3(0, 0, (size.z + z0) / 2), [size.z, z0]);
  const home = useMemo(() => target.clone().add(HOME_DIR), [target]);
  const ctx: Ctx = { material, layerMm, view, tint: stage.reference ? '#5b6470' : undefined, clipZ: view === 'layers' ? layer * TRUE_LAYER_MM + 0.01 : 1e4 };
  const [cmd, setCmd] = useState<{ dir: ViewDir; n: number } | null>(null);
  const [stopped, setStopped] = useState<boolean | null>(null); // the user took over: the auto-turn stops
  const wantSpin = stage.autoRotate ?? !reduceMotion;
  const touched = stopped === wantSpin; // re-arms when the spin toggle changes
  const [coarse] = useState(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches); // touch device: cheaper shadow and pixel ratio
  const [onControls, setControls] = useState<{ domElement: HTMLElement } | null>(null);
  useEffect(() => {
    // vertical swipes still scroll the page on touch screens; sideways drags turn the part
    if (!interactive && onControls) onControls.domElement.style.touchAction = 'pan-y';
  }, [onControls, interactive]);

  return (
    <div className={`relative h-full w-full overflow-hidden ${STAGE_BG}`}>
      <SafeCanvas
        frameloop={(stage.autoRotate ?? !reduceMotion) ? 'always' : 'demand'} // nothing moves unless it turns: draw on demand (orbit and prop changes invalidate)
        dpr={coarse ? [1, 1.5] : [1, 2]}
        shadows="percentage"
        gl={{ alpha: true }}
        onCreated={({ gl }) => { gl.localClippingEnabled = true; }}
        camera={{ position: target.clone().addScaledVector(HOME_DIR, r * 4).toArray(), up: [0, 0, 1], fov: FOV, near: 1, far: 10000 }}
      >
        <StudioLight dark={dark} light={stage.light} />
        <StageCtx.Provider value={ctx}>{children}</StageCtx.Provider>
        <HideUnderBed>{bed ? Array.from({ length: stage.plates ?? 1 }, (_, i) => <Bed key={i} dark={dark} x={(i - ((stage.plates ?? 1) - 1) / 2) * (BED_MM.x + PLATE_GAP)} />) : view !== 'mesh' && (
          <GroundShadow r={r} z={z0} dark={dark} coarse={coarse} />
        )}</HideUnderBed>
        {stage.dims && <DimBox size={size} />}
        <Rig r={r} bed={bed} cmd={cmd} target={target} home={home} instant={reduceMotion} resetKey={stage.resetKey}>{(dist) => (
        <OrbitControls
          onStart={() => setStopped(wantSpin)}
          ref={(c) => setControls(c as unknown as { domElement: HTMLElement } | null)}
          makeDefault
          target={target}
          enablePan={interactive || !!stage.pan}
          enableZoom={interactive}
          autoRotate={wantSpin && !touched}
          autoRotateSpeed={1.2}
          minPolarAngle={0}
          maxPolarAngle={Math.PI}
          enableDamping
          dampingFactor={0.08}
          minDistance={dist * 0.3}
          maxDistance={dist * 4}
        />
        )}</Rig>
      </SafeCanvas>
      {!stage.reference && <span className="pointer-events-none absolute right-2 top-2 rounded border border-gray-300/70 bg-white/80 px-1.5 py-0.5 font-mono text-[10px] text-gray-600 dark:border-gray-600 dark:bg-gray-900/80 dark:text-gray-300">
        {material} · {interactive ? `${TRUE_LAYER_MM} mm layers (assumed)` : `layers drawn ${CARD_EXAGGERATION}× larger`}
      </span>}
      {interactive && (
        <div role="toolbar" aria-label="Camera view" className="absolute left-2 top-10 flex flex-wrap gap-1">
          {([['front', 'Front'], ['side', 'Side'], ['top', 'Top'], ['bottom', 'Bottom'], ['reset', 'Reset']] as const).map(([dir, label]) => (
            <button key={dir} type="button" onClick={() => setCmd((c) => ({ dir, n: (c?.n ?? 0) + 1 }))} aria-label={dir === 'bottom' ? 'Bottom (flip: view from underneath)' : dir === 'reset' ? 'Reset camera' : `${label} view`} title={dir === 'bottom' ? 'Bottom (flip: view from underneath)' : dir === 'reset' ? 'Reset camera' : `${label} view`}
              className="flex min-h-10 items-center gap-1 whitespace-nowrap rounded border border-gray-300/80 bg-white/85 px-1.5 py-1 text-xs font-medium text-gray-800 backdrop-blur hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 dark:border-gray-600 dark:bg-gray-900/85 dark:text-gray-100 dark:hover:bg-gray-800">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
                {dir === 'reset' ? <path d="M3 7a4 4 0 1 0 1.2-2.8M3 2v3h3" /> : <><rect x="2" y="2" width="10" height="10" rx="1" />{dir === 'top' && <rect x="2" y="2" width="10" height="4" fill="currentColor" />}{dir === 'bottom' && <rect x="2" y="8" width="10" height="4" fill="currentColor" />}{dir === 'front' && <rect x="2" y="2" width="10" height="10" fill="currentColor" fillOpacity=".4" />}{dir === 'side' && <rect x="8" y="2" width="4" height="10" fill="currentColor" />}</>}
              </svg>
              {label}
            </button>
          ))}
        </div>
      )}
      {interactive && (
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-x-3 gap-y-1 bg-white/80 px-2 py-1.5 backdrop-blur dark:bg-gray-900/80">
          <div role="group" aria-label="View" className="flex overflow-hidden rounded border border-gray-300 dark:border-gray-600">
            {(stage.reference ? (['solid', 'mesh'] as const) : (['solid', 'mesh', 'layers'] as const)).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={seg(view === v)}>
                {v === 'solid' ? 'Solid' : v === 'mesh' ? 'Mesh' : 'Layers'}
              </button>
            ))}
          </div>
          {!stage.reference && <label className="flex items-center gap-1.5 text-xs text-gray-700 dark:text-gray-200">
            <input type="checkbox" checked={bed} onChange={(e) => setBed(e.target.checked)} /> On the print bed (10 mm grid)
          </label>}
          {view === 'layers' && (
            <label className="flex min-w-40 flex-1 items-center gap-2 text-xs text-gray-700 dark:text-gray-200">
              <span className="whitespace-nowrap font-mono">Layer {layer} of {total}</span>
              <input type="range" min={1} max={total} value={layer} onChange={(e) => setLayer(+e.target.value === total ? null : +e.target.value)} aria-label="Layer shown" className="min-w-0 flex-1" />
            </label>
          )}
        </div>
      )}
    </div>
  );
}
