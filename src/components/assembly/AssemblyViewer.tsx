'use client';
// The shared "viral" presentation of a multi-part kit: assembled, exploded (slider) and unboxing flat-lay views, spinning
// props and wheels, a fold slider for joints, hover/tap part labels. Lazy-load it: it pulls three.
// Reuses PrintStage (lighting, layer-line PrintMesh, draggable camera, one canvas, draw-on-demand); this file only poses parts.
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { PrintMesh, PrintStage, StageCtx, StageLoading, fitDistance, useReducedMotion } from '@/components/PrintMaterial';
import BoughtPart from './BoughtPart';
import { explodedTransform, flatLayLayout, jointTransform, lerp, spinDeg, type AssemblyPart, type V3 } from '@/lib/assembly';
import { BED_MM } from '@/lib/quote';
import { defaultColor, mainPartId, paletteHex, type PaletteKey } from '@/lib/palette';

export type AssemblyMode = 'assembled' | 'exploded' | 'unboxing';
const RAD = Math.PI / 180;
const MAX_VISUAL_RPM = 90; // a real prop turns thousands of rpm, which on screen is just a flicker

const ACCENT = '#6366f1'; // selection / hover outline
const DIM = 0.35; // opacity of the parts that are not selected
/** The key a part's colour is stored under: the printed part it is made from (its geometry key), else its own id. */
export const colorKey = (p: AssemblyPart) => (typeof p.geometry === 'string' ? p.geometry : p.id);
const isBought = (p: AssemblyPart) => !!p.bought || p.material === 'bought';

type Targets = { e: number; f: number; j: number; spin: boolean };

// A text tag for a bought part, drawn on a canvas texture (no font download), always facing the camera and on top.
function Tag({ text, z }: { text: string; z: number }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 320; c.height = 56;
    const x = c.getContext('2d')!;
    x.fillStyle = 'rgba(255,255,255,.93)'; x.strokeStyle = '#4b5563'; x.lineWidth = 3; x.setLineDash([8, 5]);
    x.beginPath(); x.roundRect(3, 3, 314, 50, 10); x.fill(); x.stroke();
    x.setLineDash([]); x.fillStyle = '#111827'; x.font = '600 28px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 160, 30, 296);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [text]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <sprite position={[0, 0, z]} scale={[44, 7.7, 1]} renderOrder={10}>
      <spriteMaterial map={tex} depthTest={false} toneMapped={false} />
    </sprite>
  );
}

// Outline of a printed part: its own mesh drawn back-faces only, grown by `edge` mm per side about its centre (geometry is centred on x/y and rests on z = 0).
function Hull({ geo, edge, opacity }: { geo: THREE.BufferGeometry; edge: number; opacity: number }) {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const b = geo.boundingBox!, hx = Math.max((b.max.x - b.min.x) / 2, 1), hy = Math.max((b.max.y - b.min.y) / 2, 1), h = Math.max(b.max.z / 2, 1);
  const sz = 1 + edge / h;
  return (
    <mesh geometry={geo} scale={[1 + edge / hx, 1 + edge / hy, sz]} position={[0, 0, h * (1 - sz)]} userData={{ fx: true }} renderOrder={-1}>
      <meshBasicMaterial color={ACCENT} side={THREE.BackSide} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

// A box outline for a bought part (a placeholder with no mesh of its own to outline).
function BoxOutline({ size, opacity }: { size: V3; opacity: number }) {
  const geo = useMemo(() => { const b = new THREE.BoxGeometry(...size), e = new THREE.EdgesGeometry(b); b.dispose(); return e; }, [size]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <lineSegments geometry={geo} renderOrder={9} userData={{ fx: true }}><lineBasicMaterial color={ACCENT} transparent opacity={opacity} depthTest={false} toneMapped={false} /></lineSegments>;
}

type Ctl = { update?: () => void; target?: THREE.Vector3; minDistance?: number } | null;
// Eases the camera to frame the selected part (bounding sphere of its current pose), or back to the whole-model fit when nothing is selected.
// Keeps the viewing direction; instant under reduced motion. Never runs before the first selection, so the stage's own first fit is left alone.
function FlyTo({ focus, groups, whole, reduce, poseKey }: { focus: string | null; groups: React.MutableRefObject<Map<string, THREE.Group>>; whole: { target: THREE.Vector3; r: number }; reduce: boolean; poseKey: string }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as Ctl;
  const invalidate = useThree((s) => s.invalidate);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const live = useRef({ whole, aspect });
  useLayoutEffect(() => { live.current = { whole, aspect }; });
  const last = useRef<{ focus: string | null; pose: string } | null>(null);
  const minD = useRef<number | null>(null);
  useEffect(() => {
    const prev = last.current;
    last.current = { focus, pose: poseKey };
    if (!focus && !prev?.focus) return; // nothing selected now or before: leave the camera alone
    if (!controls?.target) return;
    // a pose change (view mode, explode slider) while a part stays selected: wait for the parts to settle, then re-frame
    const wait = reduce || !prev || prev.focus !== focus ? 0 : 500;
    let raf = 0;
    const timer = window.setTimeout(() => {
      const { whole: w, aspect: a } = live.current;
      const wholeDist = fitDistance(w.r, a);
      const g = focus ? groups.current.get(focus) : null;
      let to = w.target, dist = wholeDist;
      if (g) {
        const sp = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere());
        to = sp.center; dist = Math.min(wholeDist, fitDistance(Math.max(sp.radius, 3), a));
      }
      const ctl = controls as NonNullable<Ctl>;
      if (minD.current == null) minD.current = ctl.minDistance ?? 0;
      ctl.minDistance = g ? Math.min(minD.current, dist * 0.8) : minD.current; // OrbitControls would otherwise refuse to come close to a small part
      if (!g) minD.current = null;
      const from = ctl.target!.clone(), off = camera.position.clone().sub(from), r0 = off.length();
      off.normalize();
      const t0 = performance.now(), ms = reduce ? 0 : 450, tgt = new THREE.Vector3();
      const step = (now: number) => {
        const k = ms ? Math.min(1, (now - t0) / ms) : 1, e = 1 - Math.pow(1 - k, 3);
        tgt.copy(from).lerp(to, e);
        ctl.target!.copy(tgt);
        camera.position.copy(tgt).addScaledVector(off, r0 + (dist - r0) * e);
        ctl.update?.();
        invalidate();
        if (k < 1) raf = requestAnimationFrame(step);
      };
      step(t0);
    }, wait);
    return () => { window.clearTimeout(timer); cancelAnimationFrame(raf); };
  }, [focus, poseKey, reduce, controls, camera, groups, invalidate]);
  return null;
}

function Scene({ parts, geometries, flat, targets, tags, reduce, hover, selected, colors, edge, whole, poseKey, onHover, onPick, onEmpty, marked }: {
  marked?: (p: AssemblyPart) => boolean; parts: AssemblyPart[]; geometries?: Record<string, THREE.BufferGeometry>; flat: Record<string, [number, number, number]>;
  targets: Targets; tags: boolean; reduce: boolean; hover: string | null; selected: string | null; colors?: Record<string, PaletteKey>; edge: number; whole: { target: THREE.Vector3; r: number }; poseKey: string;
  onHover: (id: string | null) => void; onPick: (id: string) => void; onEmpty: () => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const groups = useRef(new Map<string, THREE.Group>());
  const tgt = useRef(targets);
  const cur = useRef({ e: reduce ? targets.e : 0, f: reduce ? targets.f : 0, j: targets.j, spinT: 0 });
  const mainId = useMemo(() => mainPartId(parts), [parts]);
  const gl = useThree((s) => s.gl);
  const view = useContext(StageCtx).view; // Solid/Mesh/Layers: PrintMesh swaps its material on a change, so the dimming is re-applied
  // tap vs drag: a tap moves < 6 px and lasts < 300 ms (capture listeners run before R3F's; the empty-canvas check waits a tick for a part to claim the tap)
  const tap = useRef({ x: 0, y: 0, t: 0, ok: false, hit: false, id: -1, multi: false });
  const emptyRef = useRef(onEmpty);
  useLayoutEffect(() => { emptyRef.current = onEmpty; });
  useEffect(() => {
    const el = gl.domElement, k = tap.current;
    const down = (e: PointerEvent) => {
      if (k.id !== -1 && e.pointerId !== k.id) { k.multi = true; return; } // a second finger (pinch): not a tap
      k.x = e.clientX; k.y = e.clientY; k.t = performance.now(); k.ok = false; k.hit = false; k.id = e.pointerId; k.multi = false;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== k.id || !e.isPrimary) { if (e.pointerId === k.id) k.id = -1; return; }
      k.id = -1;
      k.ok = !k.multi && Math.hypot(e.clientX - k.x, e.clientY - k.y) < 6 && performance.now() - k.t < 300;
      if (k.ok) window.setTimeout(() => { if (!k.hit) emptyRef.current(); }, 0);
    };
    el.addEventListener('pointerdown', down, true);
    const cancel = () => { k.id = -1; k.ok = false; };
    el.addEventListener('pointerup', up, true);
    el.addEventListener('pointercancel', cancel, true);
    return () => { el.removeEventListener('pointerdown', down, true); el.removeEventListener('pointerup', up, true); el.removeEventListener('pointercancel', cancel, true); };
  }, [gl]);
  // dim every part but the selected one: swap in a translucent clone of each mesh material (the shared materials of BoughtPart are never touched)
  useEffect(() => {
    const swapped: THREE.Mesh[] = [];
    if (selected) groups.current.forEach((g, id) => {
      if (id === selected) return;
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || m.userData.fx) return;
        const orig = m.material, fade = (x: THREE.Material) => { const c = x.clone(); c.transparent = true; c.opacity = x.opacity * DIM; c.depthWrite = false; c.onBeforeCompile = x.onBeforeCompile; c.customProgramCacheKey = x.customProgramCacheKey; return c; };
        m.userData.orig = orig;
        m.userData.clone = m.material = Array.isArray(orig) ? orig.map(fade) : fade(orig);
        swapped.push(m);
      });
    });
    invalidate();
    return () => {
      for (const m of swapped) {
        [m.userData.clone].flat().forEach((x: THREE.Material) => x.dispose());
        if (m.material !== m.userData.clone) continue; // the material was replaced meanwhile (a view change): nothing of ours to undo
        m.material = m.userData.orig;
      }
      invalidate();
    };
  }, [selected, parts, geometries, colors, view, invalidate]);
  const tmp = useMemo(() => ({ q: new THREE.Quaternion(), id: new THREE.Quaternion(), s: new THREE.Quaternion(), a: new THREE.Vector3(), p: new THREE.Vector3() }), []);
  useEffect(() => { tgt.current = targets; invalidate(); }, [targets, parts, flat, reduce, invalidate]); // the poses are set by hand, not by props: ask for a frame

  useFrame((_, dt) => {
    const t = tgt.current, c = cur.current;
    const k = reduce ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 7);
    let moving = false;
    for (const key of ['e', 'f', 'j'] as const) {
      c[key] += (t[key] - c[key]) * k;
      if (Math.abs(t[key] - c[key]) < 0.0008) c[key] = t[key]; else moving = true;
    }
    if (t.spin && !reduce) c.spinT += Math.min(dt, 0.05);
    for (const p of parts) {
      const g = groups.current.get(p.id);
      if (!g) continue;
      let pose = explodedTransform(p, c.e);
      if (p.joint) pose = jointTransform(p, lerp(p.joint.min, p.joint.max, c.j), pose);
      const fp = flat[p.id];
      tmp.p.set(...pose.position);
      if (fp) tmp.p.lerp(tmp.a.set(...fp), c.f);
      g.position.copy(tmp.p);
      g.quaternion.set(...pose.quaternion).slerp(tmp.id, c.f); // unboxing shows parts as printed: unrotated
      if (p.spin && c.spinT > 0) g.quaternion.multiply(tmp.s.setFromAxisAngle(tmp.a.set(...p.spin.axis).normalize(), spinDeg({ rpm: Math.min(p.spin.rpm, MAX_VISUAL_RPM) }, c.spinT) * RAD));
    }
    if (moving || (t.spin && !reduce)) invalidate();
  });

  return (
    <>
      {parts.map((p) => {
        const geo = typeof p.geometry === 'string' ? geometries?.[p.geometry] : p.geometry;
        const sz = p.size[2];
        const lift = geo?.boundingBox ? -(geo.boundingBox.min.z + geo.boundingBox.max.z) / 2 : -sz / 2;
        return (
          <group
            key={p.id}
            ref={(g) => { if (g) groups.current.set(p.id, g); else groups.current.delete(p.id); }}
            onPointerOver={(e) => { e.stopPropagation(); if (e.pointerType !== 'touch') onHover(p.id); }}
            onPointerOut={() => onHover(null)}
            onPointerUp={(e) => { if (!tap.current.ok) return; e.stopPropagation(); tap.current.hit = true; onPick(p.id); }}
          >
            {isBought(p) ? (
              <>
                <BoughtPart part={p} />
                {tags && <Tag text={`Bought · ${p.label}`} z={sz / 2 + 7} />}
                {(p.id === selected || p.id === hover) && <BoxOutline size={p.size} opacity={p.id === selected ? 1 : 0.55} />}
              </>
            ) : geo ? (
              <group position={[0, 0, lift]}>
                <PrintMesh geometry={geo} material={p.material as Exclude<AssemblyPart['material'], 'bought'>} color={colors?.[colorKey(p)] ? paletteHex(colors[colorKey(p)]) : !['PLA', 'PETG', 'ABS'].includes(p.material) ? undefined : paletteHex(defaultColor(p, mainId))} />
                {(p.id === selected || p.id === hover) && <Hull geo={geo} edge={edge * (p.id === selected ? 1 : 0.55)} opacity={p.id === selected ? 1 : 0.6} />}
                {marked?.(p) && <mesh geometry={geo}><meshBasicMaterial color="#6366f1" transparent opacity={0.45} depthWrite={false} polygonOffset polygonOffsetFactor={-2} /></mesh>}
              </group>
            ) : null}
          </group>
        );
      })}
      <FlyTo focus={selected} groups={groups} whole={whole} reduce={reduce} poseKey={poseKey} />
    </>
  );
}

const ICONS = {
  assembled: 'M21 16V8l-9-5-9 5v8l9 5 9-5zM3.3 7L12 12l8.7-5M12 22V12',
  exploded: 'M12 2v6M9 5l3-3 3 3M12 22v-6M9 19l3 3 3-3M2 12h6M5 9l-3 3 3 3M22 12h-6M19 9l3 3-3 3',
  unboxing: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  spin: 'M21 12a9 9 0 11-3-6.7L21 8M21 3v5h-5',
  fold: 'M4 20L12 4l8 16M12 4v16',
} as const;
const Ico = ({ n }: { n: keyof typeof ICONS }) => (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0"><path d={ICONS[n]} /></svg>
);
const btn = (on: boolean) => `flex min-h-11 items-center whitespace-nowrap gap-1.5 rounded-lg border px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:opacity-50 ${on ? 'border-gray-900 bg-gray-900 text-white dark:border-gray-100 dark:bg-gray-100 dark:text-gray-900' : 'border-gray-300 bg-white text-gray-800 hover:border-indigo-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100'}`;

/** geometries: builder key -> geometry, for parts whose `geometry` is a string (a part whose key is missing is skipped until it arrives). */
/** focusId: a part id, or a builder key, to tint in the model (set from outside, e.g. a parts list). */
export default function AssemblyViewer({ parts, geometries, className = 'h-[360px] sm:h-[480px]', focusId, plates, selected, onSelect, colors, onWholeKit }: { selected?: string | null /* controlled selection (part id); omit to let the viewer keep it */; onSelect?: (id: string | null) => void; colors?: Record<string, PaletteKey> /* colour per colorKey(part); missing = default look */; onWholeKit?: () => void /* tap on empty canvas with nothing selected */; plates?: number /* kit without assembly data: parts already laid out on this many print plates; only Plates and Spin */; parts: AssemblyPart[]; geometries?: Record<string, THREE.BufferGeometry>; className?: string; focusId?: string | null }) {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<AssemblyMode>(plates ? 'unboxing' : 'assembled');
  const [explode, setExplode] = useState(1); // slider, 0..1
  const [fold, setFold] = useState(0); // slider, 0..1 of each joint's range
  const [spin, setSpin] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [own, setOwn] = useState<string | null>(null);
  const cur = selected !== undefined ? selected : own;
  const picked = parts.some((p) => p.id === cur) ? cur : null;
  const setPicked = (f: (c: string | null) => string | null) => { const n = f(picked); if (onSelect) onSelect(n); else setOwn(n); };
  useEffect(() => { // Esc: back to the whole kit
    if (!picked) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (onSelect) onSelect(null); else setOwn(null); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [picked, onSelect]);
  const lay = useMemo(() => (plates ? { positions: Object.fromEntries(parts.map((p) => [p.id, p.position])), fits: true, extent: { x: 0, y: 0 } } : flatLayLayout(parts, BED_MM)), [parts, plates]);
  const size = useMemo(() => { // bounds of the CURRENT mode only; PrintStage fits the bounding sphere
    let x = 1, y = 1, top = 1, bottom = 0;
    for (const p of parts) {
      const pos = mode === 'unboxing' ? lay.positions[p.id] : mode === 'exploded' ? [p.position[0] + p.explode[0] * explode, p.position[1] + p.explode[1] * explode, p.position[2] + p.explode[2] * explode] : p.position;
      x = Math.max(x, Math.abs(pos[0]) + p.size[0] / 2); y = Math.max(y, Math.abs(pos[1]) + p.size[1] / 2);
      top = Math.max(top, pos[2] + p.size[2] / 2); bottom = Math.min(bottom, pos[2] - p.size[2] / 2);
    }
    return { x: 2 * x, y: 2 * y, z: top, z0: bottom };
  }, [parts, lay, mode, explode]);
  const loading = parts.some((p) => typeof p.geometry === 'string' && !geometries?.[p.geometry]);
  const targets = useMemo<Targets>(() => ({ e: mode === 'exploded' ? explode : 0, f: mode === 'unboxing' ? 1 : 0, j: fold, spin }), [mode, explode, fold, spin]);
  const stage = useMemo(() => (plates ? { pan: true, autoRotate: spin, bed: true, plates } : { pan: true, autoRotate: false }), [plates, spin]);
  const hasSpin = parts.some((p) => p.spin), hasJoint = parts.some((p) => p.joint);
  const shown = parts.find((p) => p.id === (hover ?? picked));
  const whole = useMemo(() => ({ target: new THREE.Vector3(0, 0, (size.z + size.z0) / 2), r: Math.hypot(size.x, size.y, size.z - size.z0) / 2 }), [size]); // same sphere PrintStage fits
  const emptyTap = () => { if (picked) setPicked(() => null); else onWholeKit?.(); };
  const MODES: [AssemblyMode, string][] = plates ? [['unboxing', 'Plates']] : [['assembled', 'Assembled'], ['exploded', 'Exploded'], ['unboxing', 'Unboxing']];

  return (
    <div className="space-y-3">
      <div className={`relative w-full overflow-hidden rounded-xl ${className}`}>
        <PrintStage size={size} interactive reduceMotion={reduce} stage={stage}>
          <Scene parts={parts} geometries={geometries} flat={lay.positions} targets={targets} tags={mode !== 'assembled'} reduce={reduce} hover={hover} selected={picked} colors={colors} edge={whole.r * 0.006} whole={whole} poseKey={`${mode}:${explode}`} onHover={setHover} onPick={(id) => setPicked((c) => (c === id ? null : id))} onEmpty={emptyTap} marked={focusId ? (p) => p.id === focusId || p.geometry === focusId : undefined} />
        </PrintStage>
        {loading && <StageLoading reduce={reduce} />}
        <p role="status" aria-live="polite" className="pointer-events-none absolute left-2 top-2 max-w-[70%] rounded border border-gray-300/70 bg-white/90 px-2 py-1 text-xs font-medium text-gray-900 dark:border-gray-600 dark:bg-gray-900/90 dark:text-gray-100">
          {shown ? `${shown.label} · ${shown.bought || shown.material === 'bought' ? 'bought separately, not printed' : `printed in ${shown.material}`}` : 'Tap a part to customise'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="View" className="flex flex-wrap gap-2">
          {MODES.map(([m, label]) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={btn(mode === m)}><Ico n={m} />{label}</button>
          ))}
        </div>
        {(hasSpin || plates) && (
          <button type="button" aria-pressed={spin} disabled={reduce} title={reduce ? 'Off because your device asks for reduced motion' : undefined} onClick={() => setSpin((s) => !s)} className={btn(spin)}><Ico n="spin" />Spin</button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {mode === 'exploded' && (
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-gray-900 dark:text-gray-100">
            <span className="w-20 shrink-0">Explode {Math.round(explode * 100)}%</span>
            <input type="range" min={0} max={1} step={0.01} value={explode} onChange={(e) => setExplode(+e.target.value)} aria-label="Explode amount" className="h-8 min-w-0 flex-1" />
          </label>
        )}
        {hasJoint && (
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-gray-900 dark:text-gray-100">
            <span className="flex w-20 shrink-0 items-center gap-1"><Ico n="fold" />Fold</span>
            <input type="range" min={0} max={1} step={0.01} value={fold} onChange={(e) => setFold(+e.target.value)} aria-label="Fold amount" className="h-8 min-w-0 flex-1" />
          </label>
        )}
      </div>
      {mode === 'unboxing' && !plates && !lay.fits && <p className="text-xs text-amber-700 dark:text-amber-300">These parts need more than one {BED_MM.x} mm bed.</p>}

      <ul aria-label="Parts" className="flex flex-wrap gap-2">
        {parts.map((p) => {
          const bought = p.bought || p.material === 'bought';
          return (
            <li key={p.id}>
              <button type="button" aria-pressed={picked === p.id} onClick={() => setPicked((c) => (c === p.id ? null : p.id))} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${bought ? 'border-dashed' : ''} ${picked === p.id ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-gray-400 bg-white text-gray-800 dark:border-gray-500 dark:bg-gray-900 dark:text-gray-100'}`}>
                {p.label}{bought ? ' (bought)' : ''}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
