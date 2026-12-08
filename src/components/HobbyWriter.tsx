'use client';
// Writing-arm demo: a two-link desk arm writes "Hello" in ink, lifts the pen between strokes, then the ink fades and it starts over.
// Animation only (not a physics result); procedural parts, no assets.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { Bx, Cy, M, Servo, clamp, smooth, useDisposable, type View } from './HobbyKit';

const TAU = Math.PI * 2;
const L1 = 0.55, L2 = 0.55, BZ = -0.5; // link lengths, base position (x = 0)
const TOP = 0.04, INK = 0.0455, Y1 = 0.2, Y2 = 0.315, LIFT = 0.06; // board top, ink height, link heights, pen lift
const PEN0 = INK - Y2; // pen group height (relative to link 2) with the tip on the paper

// ---------- the word, as single-line strokes (x right, v up, metres on the paper) ----------
const ell = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number) =>
  Array.from({ length: 21 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 20; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as [number, number]; });
const LETTERS: { w: number; strokes: [number, number][][] }[] = [
  { w: 0.18, strokes: [[[0, 0.34], [0, 0]], [[0.18, 0.34], [0.18, 0]], [[0, 0.17], [0.18, 0.17]]] }, // H
  { w: 0.13, strokes: [[[0, 0.1], [0.13, 0.1], ...ell(0.065, 0.1, 0.065, 0.1, 0, 1.8 * Math.PI)]] }, // e
  { w: 0, strokes: [[[0, 0.34], [0, 0]]] }, // l
  { w: 0, strokes: [[[0, 0.34], [0, 0]]] }, // l
  { w: 0.13, strokes: [ell(0.065, 0.1, 0.065, 0.1, Math.PI / 2, Math.PI / 2 + TAU)] }, // o
];
const GAP = 0.085, BASE = 0.42, HOME: [number, number] = [0.6, 0.25];
const SPEED = 0.5, TRAVEL = 1.1, PEN_T = 0.16; // m/s writing, m/s pen up, s to lift or lower

// timeline of nodes (time, x, z, pen height 0 = down .. 1 = up); between two "down" nodes the pen draws
const T: number[] = [], X: number[] = [], Z: number[] = [], H: number[] = [];
{
  let t = 0, cx = -(LETTERS.reduce((s, l) => s + l.w, 0) + GAP * (LETTERS.length - 1)) / 2, px = HOME[0], pz = HOME[1];
  const add = (dt: number, x: number, z: number, h: number) => { t += dt; T.push(t); X.push(x); Z.push(z); H.push(h); px = x; pz = z; };
  add(0, px, pz, 1);
  for (const l of LETTERS) {
    for (const st of l.strokes) {
      const pts = st.map(([a, b]) => [cx + a, BASE - b] as const);
      add(Math.max(0.12, Math.hypot(pts[0][0] - px, pts[0][1] - pz) / TRAVEL), pts[0][0], pts[0][1], 1);
      add(PEN_T, pts[0][0], pts[0][1], 0);
      for (let i = 1; i < pts.length; i++) add(Math.hypot(pts[i][0] - px, pts[i][1] - pz) / SPEED, pts[i][0], pts[i][1], 0);
      add(PEN_T, px, pz, 1);
    }
    cx += l.w + GAP;
  }
  add(Math.hypot(HOME[0] - px, HOME[1] - pz) / TRAVEL, HOME[0], HOME[1], 1);
}
const N = T.length, T_END = T[N - 1], FADE_AT = T_END + 1.4, FADE = 0.8, CYCLE = FADE_AT + FADE + 0.5;
const OFF = 0.62 * T_END; // clock 0 (the still pose) lands mid-word

// ink: one quad per drawn segment, all preset; drawRange grows and only the segment under the pen is rewritten
const SEGOF: number[] = [], BEFORE: number[] = [], S0: number[] = [], S1: number[] = [];
{
  let n = 0;
  for (let i = 0; i < N; i++) {
    BEFORE.push(n);
    if (i < N - 1 && H[i] === 0 && H[i + 1] === 0) { SEGOF.push(n++); S0.push(i); S1.push(i + 1); } else SEGOF.push(-1);
  }
}
const NSEG = S0.length, HW = 0.0055;
const SDX = S0.map((a, s) => { const l = Math.hypot(X[S1[s]] - X[a], Z[S1[s]] - Z[a]) || 1; return (X[S1[s]] - X[a]) / l; });
const SDZ = S0.map((a, s) => { const l = Math.hypot(X[S1[s]] - X[a], Z[S1[s]] - Z[a]) || 1; return (Z[S1[s]] - Z[a]) / l; });
function quad(p: Float32Array, s: number, ex: number, ez: number) {
  const dx = SDX[s], dz = SDZ[s], bx = X[S0[s]] - dx * HW, bz = Z[S0[s]] - dz * HW, cx = ex + dx * HW, cz = ez + dz * HW, nx = -dz * HW, nz = dx * HW, o = s * 12;
  p.set([bx + nx, INK, bz + nz, bx - nx, INK, bz - nz, cx + nx, INK, cz + nz, cx - nx, INK, cz - nz], o);
}

const pen = { x: 0, z: 0, h: 1, i: 0 };
/** pen position and height at loop time t; pen.i = index of the node it just left */
function penAt(t: number) {
  if (t >= T_END) { pen.x = HOME[0]; pen.z = HOME[1]; pen.h = 1; pen.i = N - 1; return; }
  let lo = 0, hi = N - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
  const k = clamp((t - T[lo]) / (T[hi] - T[lo])), down = H[lo] === 0 && H[hi] === 0, e = down ? k : smooth(k);
  pen.x = X[lo] + (X[hi] - X[lo]) * e; pen.z = Z[lo] + (Z[hi] - Z[lo]) * e; pen.h = H[lo] + (H[hi] - H[lo]) * smooth(k); pen.i = lo;
}

const wrap = (a: number) => a - TAU * Math.round(a / TAU);
export function WritingArm() {
  const s1 = useRef<Group>(null), s2 = useRef<Group>(null), pg = useRef<Group>(null), lever = useRef<Group>(null), last = useRef(-1);
  const paper = useDisposable(() => new MeshStandardMaterial({ color: '#fbfaf6', roughness: 0.9 }), []);
  const wood = useDisposable(() => new MeshStandardMaterial({ color: '#a9825a', roughness: 0.75 }), []);
  const ink = useDisposable(() => new MeshBasicMaterial({ color: '#1b3bd4', transparent: true, side: DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), []);
  const geo = useDisposable(() => {
    const g = new BufferGeometry(), pos = new Float32Array(Math.max(1, NSEG) * 12), idx = new Uint16Array(Math.max(1, NSEG) * 6);
    for (let s = 0; s < NSEG; s++) { quad(pos, s, X[S1[s]], Z[S1[s]]); idx.set([4 * s, 4 * s + 1, 4 * s + 2, 4 * s + 1, 4 * s + 3, 4 * s + 2], s * 6); }
    g.setAttribute('position', new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage));
    g.setIndex(new BufferAttribute(idx, 1));
    g.setDrawRange(0, 0);
    return g;
  }, []);
  useFrame((s) => {
    const t = (s.clock.elapsedTime + OFF) % CYCLE;
    penAt(t);
    // two-link IK in the table plane (link directions are measured from +Z towards +X; the elbow bends towards +X)
    const dx = pen.x, dz = pen.z - BZ, d = Math.min(Math.hypot(dx, dz), L1 + L2 - 1e-3);
    const a1 = Math.atan2(dx, dz) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const a2 = Math.atan2(dx - L1 * Math.sin(a1), dz - L1 * Math.cos(a1));
    if (s1.current) s1.current.rotation.y = a1;
    if (s2.current) s2.current.rotation.y = wrap(a2 - a1);
    if (pg.current) pg.current.position.y = PEN0 + LIFT * pen.h;
    if (lever.current) lever.current.rotation.z = -Math.asin(clamp((-0.1595 + LIFT * pen.h + 0.13) / 0.075, -1, 1));
    // ink
    const pos = geo.getAttribute('position') as BufferAttribute, cur = t >= T_END ? -1 : SEGOF[pen.i];
    let n = t >= T_END ? NSEG : BEFORE[pen.i] + (cur >= 0 ? 1 : 0), dirty = false;
    if (last.current >= 0 && last.current !== cur) { quad(pos.array as Float32Array, last.current, X[S1[last.current]], Z[S1[last.current]]); dirty = true; }
    if (cur >= 0) { quad(pos.array as Float32Array, cur, pen.x, pen.z); dirty = true; }
    last.current = cur;
    if (dirty) pos.needsUpdate = true;
    if (t >= FADE_AT + FADE) n = 0;
    geo.setDrawRange(0, n * 6);
    ink.opacity = t > FADE_AT ? 1 - smooth((t - FADE_AT) / FADE) : 1;
  });
  return (
    <>
      <Bx s={[1.5, TOP, 1.4]} p={[0, TOP / 2, -0.05]} m={wood} rad={0.01} />
      <mesh position={[0, TOP + 0.002, 0.25]} material={paper}><boxGeometry args={[1, 0.004, 0.6]} /></mesh>
      {[-0.47, 0.47].map((x, i) => <Bx key={i} s={[0.09, 0.003, 0.03]} p={[x, TOP + 0.005, i ? -0.03 : 0.52]} r={[0, i ? 0.6 : -0.6, 0]} m={M.petgOrange} />)}
      <mesh geometry={geo} material={ink} frustumCulled={false} renderOrder={1} />
      {/* base, shoulder servo */}
      <group position={[0, 0, BZ]}>
        <Bx s={[0.36, 0.03, 0.36]} p={[0, TOP + 0.015, 0]} m={M.carbonEdge} rad={0.01} />
        <Bx s={[0.1, 0.04, 0.1]} p={[0.2, 0.06, 0]} m={M.pcb} rad={0.005} />
        <Servo p={[0, 0.11, 0.048]} r={[-Math.PI / 2, 0, 0]} k={1.6} />
        <group ref={s1} position={[0, Y1, 0]}>
          <Cy r={0.055} h={0.03} m={M.petgBlue} seg={28} />
          <Bx s={[0.11, 0.03, L1 + 0.15]} p={[0, 0, L1 / 2 + 0.05]} m={M.petgBlue} rad={0.02} />
          <Servo p={[0, 0.0475, L1 + 0.039]} r={[-Math.PI / 2, 0, 0]} k={1.3} />
          <group ref={s2} position={[0, Y2 - Y1, L1]}>
            <Cy r={0.05} h={0.03} m={M.petgOrange} seg={28} />
            <Bx s={[0.1, 0.03, L2 + 0.14]} p={[0, 0, L2 / 2]} m={M.petgOrange} rad={0.02} />
            {/* pen clamp and lift servo at the end of link 2 */}
            <group position={[0, 0, L2]}>
              <Bx s={[0.075, 0.125, 0.075]} p={[0, -0.0275, 0]} m={M.plaIndigo} rad={0.015} />
              <Bx s={[0.12, 0.02, 0.07]} p={[0.09, -0.104, 0]} m={M.plaWhite} rad={0.004} />
              <Servo p={[0.131, -0.154, 0]} r={[0, -Math.PI / 2, 0]} k={0.8} />
              <group ref={lever} position={[0.1, -0.13, 0]}>
                <Bx s={[0.085, 0.014, 0.012]} p={[-0.0375, 0, 0]} m={M.horn} rad={0.004} />
              </group>
              <group ref={pg} position={[0, PEN0, 0]}>
                <Cy r={0.003} top={0.014} h={0.035} p={[0, 0.0175, 0]} m={M.alu} seg={12} />
                <Cy r={0.014} h={0.12} p={[0, 0.095, 0]} m={M.black} seg={16} />
                <Cy r={0.014} h={0.08} p={[0, 0.2, 0]} m={M.petgBlue} seg={16} />
                <Cy r={0.02} h={0.025} p={[0, 0.11, 0]} m={M.carbon} seg={16} />
                <Bx s={[0.012, 0.012, 0.016]} p={[0.02, 0.11, 0]} m={M.steel} />
              </group>
            </group>
          </group>
        </group>
      </group>
    </>
  );
}

export const VIEWS: Record<string, View> = {
  writer: { dir: [0.45, 1.45, 1.9], at: [0, 0.16, -0.05], half: [0.8, 0.3, 0.72], ground: 1.1 },
};
