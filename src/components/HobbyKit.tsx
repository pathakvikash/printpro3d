'use client';
// Shared pieces for the /drones and /robotics demos: PBR materials, small part components, lighting, camera drift, props with
// motion-blur discs, a flight path and a 2-link leg. Procedural only (no assets). Loaded with HobbyScene, never in the first load.
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, RoundedBox } from '@react-three/drei';
import {
  BufferGeometry, CatmullRomCurve3, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, MeshStandardMaterial, Object3D, Shape, TubeGeometry,
  Vector3, CylinderGeometry, CircleGeometry, CanvasTexture, MeshBasicMaterial, SRGBColorSpace, type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const smooth = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
export const smoother = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * k * (k * (k * 6 - 15) + 10); };
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);

const std = (color: string, roughness: number, metalness: number, o: Partial<ConstructorParameters<typeof MeshStandardMaterial>[0]> = {}) =>
  new MeshStandardMaterial({ color, roughness, metalness, ...o });

// shared by every demo of one canvas; disposed when the scene unmounts (see HobbyScene)
export const M = {
  carbon: std('#15171b', 0.34, 0.45),
  carbonEdge: std('#23262c', 0.5, 0.3),
  alu: std('#b9bec7', 0.32, 0.92),
  steel: std('#d0d4db', 0.28, 1),
  black: std('#101114', 0.55, 0.2),
  rubber: std('#17181b', 0.92, 0),
  plaWhite: std('#e8e6df', 0.62, 0),
  plaIndigo: std('#4f52c8', 0.58, 0),
  petgOrange: std('#f08a24', 0.4, 0.02),
  petgBlue: std('#2e6fe0', 0.38, 0.02),
  pcb: std('#1f4a3a', 0.5, 0.3),
  gold: std('#d8b04a', 0.3, 1),
  copper: std('#b46a3c', 0.35, 1),
  servo: std('#22262e', 0.5, 0.15),
  horn: std('#f1f1ee', 0.5, 0),
  glass: std('#0a0d14', 0.08, 0.9),
  lipo: std('#202a46', 0.55, 0.05),
  red: std('#e24a3b', 0.5, 0),
  ledRed: std('#ff2d2d', 0.4, 0, { emissive: '#ff1a1a', emissiveIntensity: 1.6 }),
  ledGreen: std('#3dff72', 0.4, 0, { emissive: '#22ff55', emissiveIntensity: 1.6 }),
  ledWhite: std('#ffffff', 0.4, 0, { emissive: '#dfe8ff', emissiveIntensity: 1.4 }),
  eye: std('#8be9ff', 0.3, 0, { emissive: '#4fd8ff', emissiveIntensity: 1.8 }),
  strap: std('#e4e4e0', 0.8, 0),
  leather: std('#9e1b1b', 0.42, 0),
  seam: std('#b52222', 0.7, 0),
};
export const disposeMaterials = () => Object.values(M).forEach((m) => m.dispose());

// geometry that is freed when the component unmounts
export function useDisposable<T extends { dispose(): void }>(make: () => T, deps: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  const v = useMemo(make, deps);
  useEffect(() => () => v.dispose(), [v]);
  return v;
}

type V3 = [number, number, number];
type Pl = { p?: V3; r?: V3; m?: Material };
export function Bx({ s, p, r, m = M.black, rad = 0 }: Pl & { s: V3; rad?: number }) {
  if (rad > 0) return <RoundedBox args={s} radius={Math.min(rad, Math.min(...s) / 2 - 1e-4)} smoothness={2} position={p} rotation={r} material={m} />;
  return <mesh position={p} rotation={r} material={m}><boxGeometry args={s} /></mesh>;
}
export function Cy({ r: rad, h, p, rot, m = M.black, seg = 20, top }: { r: number; h: number; p?: V3; rot?: V3; m?: Material; seg?: number; top?: number }) {
  return <mesh position={p} rotation={rot} material={m}><cylinderGeometry args={[top ?? rad, rad, h, seg]} /></mesh>;
}
export function Ball({ r, p, m = M.black, sc }: { r: number; p?: V3; m?: Material; sc?: V3 }) {
  return <mesh position={p} scale={sc} material={m}><sphereGeometry args={[r, 20, 14]} /></mesh>;
}

/** Many identical small parts (screws, standoffs) in one draw call; axis is the cylinder's Y, rotated by `rot`. */
export function Studs({ pts, r, h, m = M.alu, seg = 6, rot }: { pts: V3[]; r: number; h: number; m?: Material; seg?: number; rot?: V3 }) {
  const ref = useRef<InstancedMesh>(null);
  const geo = useDisposable(() => new CylinderGeometry(r, r, h, seg), [r, h, seg]);
  useLayoutEffect(() => {
    const im = ref.current; if (!im) return;
    const o = new Object3D(); // rot turns each stud about its own centre (on the mesh it would swing the positions too)
    if (rot) o.rotation.set(...rot);
    pts.forEach((q, i) => { o.position.set(...q); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.instanceMatrix.needsUpdate = true;
  }, [pts, rot]);
  return <instancedMesh ref={ref} args={[geo, m, pts.length]} frustumCulled={false} />;
}

export function Cable({ pts, r = 0.006, m = M.black }: { pts: V3[]; r?: number; m?: Material }) {
  const geo = useDisposable(() => new TubeGeometry(new CatmullRomCurve3(pts.map((q) => new Vector3(...q))), 24, r, 6), [pts, r]);
  return <mesh geometry={geo} material={m} />;
}

/** A hobby servo (about 23 x 12 x 24 mm at k = 1 when 1 unit is 250 mm). Output horn faces +Z at y = +0.03. */
export function Servo({ p, r, k = 1 }: { p?: V3; r?: V3; k?: number }) {
  return (
    <group position={p} rotation={r} scale={k}>
      <Bx s={[0.092, 0.1, 0.05]} rad={0.004} m={M.servo} p={[0, -0.01, 0]} />
      <Bx s={[0.13, 0.014, 0.05]} rad={0.003} m={M.servo} p={[0, -0.03, 0]} />
      <Studs pts={[[-0.058, -0.03, 0.0], [0.058, -0.03, 0.0]]} r={0.006} h={0.056} seg={8} rot={[Math.PI / 2, 0, 0]} />
      <Cy r={0.026} h={0.01} p={[0, 0.03, 0.03]} rot={[Math.PI / 2, 0, 0]} m={M.servo} />
      <Cy r={0.021} h={0.006} p={[0, 0.03, 0.037]} rot={[Math.PI / 2, 0, 0]} m={M.horn} />
      <Bx s={[0.012, 0.05, 0.005]} p={[0, 0.03, 0.041]} m={M.horn} rad={0.002} />
      <Cy r={0.005} h={0.006} p={[0, 0.03, 0.045]} rot={[Math.PI / 2, 0, 0]} m={M.steel} seg={6} />
      <Bx s={[0.05, 0.02, 0.002]} p={[0, -0.02, 0.0255]} m={M.horn} />
      <Bx s={[0.03, 0.012, 0.01]} p={[0.0, -0.062, 0]} m={M.black} />
    </group>
  );
}

// ---------- lighting, shadows and camera ----------
export function Stage({ v, run }: { v: { ground: number; shadow?: number }; run: boolean }) {
  return (
    <>
      <Environment resolution={128} frames={1} environmentIntensity={0.8}>
        <Lightformer form="rect" intensity={3.2} position={[-3, 4, 3]} scale={[6, 4, 1]} onUpdate={(l) => l.lookAt(0, 0, 0)} />
        <Lightformer form="rect" intensity={2.2} position={[4, 2.5, -3]} scale={[1.5, 6, 1]} color="#bcd0ff" onUpdate={(l) => l.lookAt(0, 0, 0)} />
        <Lightformer form="ring" intensity={1.2} position={[0, 5, 0]} scale={4} onUpdate={(l) => l.lookAt(0, 0, 0)} />
        <Lightformer form="rect" intensity={0.8} position={[3, 0.5, 4]} scale={[4, 2, 1]} color="#ffe9d2" onUpdate={(l) => l.lookAt(0, 0, 0)} />
      </Environment>
      <hemisphereLight args={['#ffffff', '#8a8f9c', 0.35]} />
      <directionalLight position={[3, 5, 2.5]} intensity={1.35} color="#fff4e6" />
      <directionalLight position={[-3, 2.5, -3]} intensity={0.9} color="#a9c1ff" />
      {v.ground > 0 && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]}><circleGeometry args={[v.ground, 64]} /><meshBasicMaterial color="#8c8c92" transparent opacity={0.16} /></mesh>
          <ContactShadows position={[0, 0, 0]} scale={v.ground * 2.6} far={v.shadow ?? 1.6} blur={2.4} opacity={0.5} resolution={256} frames={run ? Infinity : 1} />
        </>
      )}
    </>
  );
}

/**
 * Frames the demo: the camera looks at `at` from direction `dir` and sits just far enough that the motion envelope (a box of
 * half-size `half` around `at`) fills `fill` of the tile in both directions, whatever the tile's aspect (375 px phone or desktop).
 * A slow orbit sway keeps the model from looking pasted on; none while the scene is a still.
 */
export const FOLLOW = 'hobby-follow';
export function CameraRig({ dir, at, half, fill = 0.68, follow = 0, run }: { dir: V3; at: V3; half: V3; fill?: number; follow?: number; run: boolean }) {
  const v = useMemo(() => ({ d: new Vector3(), r: new Vector3(), u: new Vector3(), up: new Vector3(0, 1, 0), c: new Vector3(), p: new Vector3(), aim: new Vector3(...at), first: true, obj: null as Object3D | null | undefined }), [at]);
  useFrame(({ camera, clock, size, scene }, dt) => {
    // follow > 0: the aim point trails the model (named FOLLOW) across the floor, so a flying model stays large in the tile
    if (follow && !v.obj?.parent) v.obj = scene.getObjectByName(FOLLOW); // cached: no scene walk per frame
    const target = follow ? v.obj : undefined;
    if (target) {
      target.getWorldPosition(v.p);
      v.p.set(at[0] + v.p.x * follow, at[1] + v.p.y * follow * 0.6, at[2] + v.p.z * follow); // every model rests at the origin
      if (v.first) v.aim.copy(v.p); else v.aim.lerp(v.p, 1 - Math.exp(-dt * 5));
      v.first = false;
    }
    const A = target ? v.aim : v.aim.set(...at);
    const t = clock.elapsedTime, a = run ? Math.sin(t * 0.22) * 0.32 : 0, ca = Math.cos(a), sa = Math.sin(a);
    v.d.set(dir[0] * ca + dir[2] * sa, dir[1] + (run ? Math.sin(t * 0.17) * 0.06 : 0), -dir[0] * sa + dir[2] * ca).normalize();
    v.r.crossVectors(v.up, v.d).normalize(); v.u.crossVectors(v.d, v.r);
    const fov = ((camera as { fov?: number }).fov ?? 38) * Math.PI / 360, tv = Math.tan(fov) * fill, th = tv * (size.width / Math.max(1, size.height));
    let dist = 0;
    for (let i = 0; i < 8; i++) {
      v.c.set(i & 1 ? half[0] : -half[0], i & 2 ? half[1] : -half[1], i & 4 ? half[2] : -half[2]);
      const z = v.c.dot(v.d); dist = Math.max(dist, z + Math.abs(v.c.dot(v.r)) / th, z + Math.abs(v.c.dot(v.u)) / tv);
    }
    camera.position.set(A.x + v.d.x * dist, A.y + v.d.y * dist, A.z + v.d.z * dist);
    camera.lookAt(A);
  });
  return null;
}

// ---------- propellers ----------
/** One blade outline in the XY plane (root at x = 0.1 R, tip at R), twisted about its radial axis, merged with a hub; lies flat in XZ. */
function propGeometry(R: number, blades: number) {
  const hw = (u: number) => R * (0.03 + 0.085 * Math.pow(Math.sin(Math.PI * clamp((u - 0.08) / 0.92)), 0.7));
  const sh = new Shape(), N = 14;
  for (let i = 0; i <= N; i++) { const u = 0.12 + (0.88 * i) / N; (i ? sh.lineTo : sh.moveTo).call(sh, u * R, hw(u) * 1.15); }
  for (let i = N; i >= 0; i--) { const u = 0.12 + (0.88 * i) / N; sh.lineTo(u * R, -hw(u) * 0.85); }
  const one = new ExtrudeGeometry(sh, { depth: R * 0.012, bevelEnabled: false, steps: 1 });
  const p = one.getAttribute('position');
  for (let i = 0; i < p.count; i++) { // twist: steeper pitch at the root, flatter at the tip
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = lerp(0.62, 0.2, clamp(x / R)), c = Math.cos(a), s = Math.sin(a);
    p.setXYZ(i, x, y * c - z * s, y * s + z * c);
  }
  one.rotateX(-Math.PI / 2);
  one.computeVertexNormals();
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < blades; i++) parts.push(one.clone().rotateY((Math.PI * 2 * i) / blades));
  const hub = new CylinderGeometry(R * 0.11, R * 0.13, R * 0.07, 14).toNonIndexed();
  hub.deleteAttribute('uv'); parts.forEach((g) => g.deleteAttribute('uv'));
  const merged = mergeGeometries([...parts, hub])!;
  one.dispose(); parts.forEach((g) => g.dispose()); hub.dispose();
  return merged;
}

export type RotorKit = { geo: BufferGeometry; disc: BufferGeometry; blade: MeshStandardMaterial; discMat: MeshBasicMaterial; R: number };
/** blur disc texture: a faint dark sweep, a bright tip ring (visible on light and dark tiles) and one fading ghost per blade */
function discTexture(blades: number) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d')!, h = S / 2;
  const body = x.createRadialGradient(h, h, h * 0.12, h, h, h);
  body.addColorStop(0, 'rgba(40,44,52,0)'); body.addColorStop(0.5, 'rgba(40,44,52,0.22)'); body.addColorStop(0.88, 'rgba(40,44,52,0.3)');
  body.addColorStop(0.9, 'rgba(245,247,250,0.75)'); body.addColorStop(0.97, 'rgba(245,247,250,0.6)'); body.addColorStop(1, 'rgba(30,32,38,0)');
  x.fillStyle = body; x.beginPath(); x.arc(h, h, h, 0, Math.PI * 2); x.fill();
  if (typeof x.createConicGradient === 'function') for (let b = 0; b < blades; b++) {
    const a0 = (Math.PI * 2 * b) / blades, g = x.createConicGradient(a0, h, h);
    g.addColorStop(0, 'rgba(20,22,26,0.55)'); g.addColorStop(0.09, 'rgba(20,22,26,0.14)'); g.addColorStop(0.16, 'rgba(20,22,26,0)'); g.addColorStop(1, 'rgba(20,22,26,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(h, h); x.arc(h, h, h * 0.88, a0, a0 + 1.1); x.closePath(); x.fill();
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.center.set(0.5, 0.5);
  return t;
}
export function useRotorKit(R: number, blades: number, tint = '#2a2d34'): RotorKit {
  const geo = useDisposable(() => propGeometry(R, blades), [R, blades]);
  const disc = useDisposable(() => { const g = new CircleGeometry(R * 1.0, 40); g.rotateX(-Math.PI / 2); return g; }, [R]);
  const blade = useDisposable(() => new MeshStandardMaterial({ color: tint, roughness: 0.45, metalness: 0.1, transparent: true, side: DoubleSide }), [tint]);
  const tex = useDisposable(() => discTexture(blades), [blades]);
  const discMat = useDisposable(() => new MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide }), [tex]);
  return { geo, disc, blade, discMat, R };
}
/** rate 0..1 of full speed: blades fade to a faint ghost and the blur disc fades in; the disc's ghosts drift like a camera's rolling blur */
export function blurRotor(k: RotorKit, rate: number, dt = 0) {
  const n = smooth(rate * 1.15);
  k.blade.opacity = 1 - 0.82 * n;
  k.blade.visible = k.blade.opacity > 0.02;
  k.discMat.opacity = n;
  if (k.discMat.map) k.discMat.map.rotation += dt * (0.6 + 2.4 * rate);
}

/** Brushless motor: stator base, copper windings seen through a gap, anodised bell (spins with the prop), nut and prop. Origin = motor mount top. */
export function MotorRotor({ kit, reg, i, color = '#e8561e', k = 1, nub = true }: { kit: RotorKit; reg: (i: number) => (g: Group | null) => void; i: number; color?: string; k?: number; nub?: boolean }) {
  const bell = useDisposable(() => new MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.85 }), [color]);
  return (
    <group scale={k}>
      <Cy r={0.052} h={0.03} p={[0, 0.015, 0]} m={M.carbonEdge} seg={24} />
      <Studs pts={[[0.036, 0.032, 0.0], [-0.036, 0.032, 0.0], [0, 0.032, 0.036], [0, 0.032, -0.036]]} r={0.006} h={0.012} seg={6} />
      <Cy r={0.044} h={0.022} p={[0, 0.041, 0]} m={M.copper} seg={20} />
      <group ref={reg(i)} position={[0, 0.052, 0]}>
        <Cy r={0.07} h={0.08} p={[0, 0.04, 0]} m={bell} seg={28} />
        <Cy r={0.0715} h={0.006} p={[0, 0.012, 0]} m={M.black} seg={28} />
        <Cy r={0.055} h={0.01} p={[0, 0.085, 0]} m={bell} seg={24} top={0.06} />
        {nub && <Bx s={[0.012, 0.02, 0.008]} p={[0.0, 0.05, 0.07]} m={M.black} />}
        <Cy r={0.016} h={0.024} p={[0, 0.102, 0]} m={M.steel} seg={6} />
        <mesh geometry={kit.geo} material={kit.blade} position={[0, 0.118, 0]} />
        <Cy r={0.011} h={0.01} p={[0, 0.132, 0]} m={M.alu} seg={6} />
      </group>
      {/* the disc does not spin with the bell: its texture drifts slowly instead, so the ghosts never strobe */}
      <mesh geometry={kit.disc} material={kit.discMat} position={[0, 0.17, 0]} renderOrder={1} />
    </group>
  );
}

// ---------- flight path ----------
export const CYCLE = 14;
const HEAD = { A: 1, B: 0.55 };
/** takeoff (spool up, climb), a figure-eight that starts and ends at a standstill, descent and spool down; pure function of time */
export function flightAt(t: number, h = 0.9, span = 1) {
  const c = ((t % CYCLE) + CYCLE) % CYCLE;
  const lift = c < 1.4 ? 0 : c < 3.4 ? smoother((c - 1.4) / 2) : c < 10.6 ? 1 : c < 12.4 ? 1 - smoother((c - 10.6) / 1.8) : 0;
  const a = c < 3.4 ? 0 : c < 10.6 ? 2 * Math.PI * smoother((c - 3.4) / 7.2) : 2 * Math.PI;
  const rate = c < 1.4 ? 0.28 * smooth(c / 1.4) : c < 12.4 ? 0.28 + 0.72 * smooth(lift * 1.4) : 0.28 * (1 - smooth((c - 12.4) / 1.6));
  return { x: HEAD.A * span * Math.sin(a), y: lift * h, z: HEAD.B * span * Math.sin(2 * a), yaw: Math.atan2(-2 * HEAD.B * Math.cos(2 * a), HEAD.A * Math.cos(a)), lift, rate };
}
/** pose with banking: roll into turns and nose-down while accelerating, from the path's own second derivative */
export function poseAt(t: number, h = 0.9, span = 1) {
  const e = 0.04, p0 = flightAt(t - e, h, span), p1 = flightAt(t, h, span), p2 = flightAt(t + e, h, span);
  const ax = (p0.x - 2 * p1.x + p2.x) / (e * e), az = (p0.z - 2 * p1.z + p2.z) / (e * e), ay = (p0.y - 2 * p1.y + p2.y) / (e * e);
  const fw = ax * Math.cos(p1.yaw) - az * Math.sin(p1.yaw), rt = ax * Math.sin(p1.yaw) + az * Math.cos(p1.yaw);
  const wob = Math.sin(t * 6.1) * 0.012 * p1.lift;
  return { ...p1, roll: clamp(rt * 0.11, -0.6, 0.6) + wob, pitch: clamp(-fw * 0.09, -0.5, 0.5) + Math.sin(t * 5.3) * 0.01 * p1.lift, lat: rt, ay };
}

/**
 * Wraps a multirotor: moves the root along the flight path and drives prop speed and blur.
 * children get `reg(i)` (ref for rotor i's spinning group), the shared rotor kit and a ref for extra per-frame work.
 */
export function Flyer({ R, blades, rest, h = 0.9, span = 1, dirs, children, tint, onFrame }: {
  R: number; blades: number; rest: number; h?: number; span?: number; dirs: number[]; tint?: string;
  children: (reg: (i: number) => (g: Group | null) => void, kit: RotorKit) => ReactNode;
  onFrame?: (pose: ReturnType<typeof poseAt>, t: number) => void;
}) {
  const root = useRef<Group>(null);
  const spin = useRef<(Group | null)[]>([]);
  const kit = useRotorKit(R, blades, tint);
  const regs = useRef<Map<number, (g: Group | null) => void>>(new Map());
  const reg = (i: number) => {
    let f = regs.current.get(i);
    if (!f) { f = (g: Group | null) => { spin.current[i] = g; }; regs.current.set(i, f); }
    return f;
  };
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime + 3.4, f = poseAt(t, h, span);
    const g = root.current;
    if (g) { g.rotation.order = 'YZX'; g.position.set(f.x, rest + f.y + Math.sin(t * 1.3) * 0.012 * f.lift, f.z); g.rotation.set(f.roll, f.yaw, f.pitch); }
    const w = f.rate * 170;
    spin.current.forEach((m, i) => { if (m) m.rotation.y += dt * w * (dirs[i] ?? 1); });
    blurRotor(kit, f.rate, dt);
    onFrame?.(f, t);
  });
  return <group ref={root} name={FOLLOW}>{children(reg, kit)}</group>;
}

// ---------- two-link leg (hip at the origin, foot target relative to it; knee bends forward when bend = 1) ----------
export function legAngles(tx: number, ty: number, L1: number, L2: number, bend: 1 | -1) {
  const d = Math.min(Math.hypot(tx, ty), L1 + L2 - 1e-3), al = Math.atan2(tx, -ty);
  const g = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), th1 = al + bend * g;
  const kx = L1 * Math.sin(th1), ky = -L1 * Math.cos(th1), ths = Math.atan2(tx - kx, -(ty - ky));
  return { hip: th1, knee: ths - th1, ankle: -ths };
}

/** Camera per demo (see HobbyScene): view direction, aim, half-size of the swept box, floor disc radius, shadow depth, follow factor. */
export type View = { dir: V3; at: V3; half: V3; ground: number; shadow?: number; follow?: number };
