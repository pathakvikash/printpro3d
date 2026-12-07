'use client';
// Robot demos: biped, quadruped, pick-and-place arm, hand, rover, desk pet. Animation only (not a physics result); procedural parts, no assets.
import { useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Group, LatheGeometry, Vector2, Vector3, type Mesh } from 'three';
import { Ball, Bx, Cable, Cy, FOLLOW, M, Servo, Studs, clamp, legAngles, lerp, smooth, smoother, useDisposable } from './HobbyKit';

type V3 = [number, number, number];
type Rig = { hip: Group | null; knee: Group | null; ankle: Group | null };
const TAU = Math.PI * 2;

// ---------- walkers ----------
/** One leg: servo at the hip, a U bracket thigh, a knee servo, a shin and a foot. The caller sets hip/knee/ankle rotation about Z. */
function Leg({ rig, i, L1, L2, z = 0, x = 0, w = 1, foot = true, shell = M.plaIndigo }: { rig: MutableRefObject<Rig[]>; i: number; L1: number; L2: number; z?: number; x?: number; w?: number; foot?: boolean; shell?: typeof M.plaIndigo }) {
  const set = (k: keyof Rig) => (g: Group | null) => { (rig.current[i] ||= { hip: null, knee: null, ankle: null })[k] = g; };
  const side = z < 0 ? -1 : 1;
  return (
    <group position={[x, 0, z]}>
      <Servo p={[0, -0.03, 0]} k={w * 0.9} r={[0, side < 0 ? Math.PI : 0, 0]} />
      <group ref={set('hip')}>
        {[-1, 1].map((k) => <Bx key={k} s={[0.05 * w, L1 + 0.03, 0.012]} p={[0, -L1 / 2, k * 0.034 * w]} m={shell} rad={0.012} />)}
        <Servo p={[0, -L1 - 0.03, 0]} k={w * 0.9} r={[0, side < 0 ? Math.PI : 0, 0]} />
        <Studs pts={[[0, -L1 * 0.5, 0]]} r={0.01} h={0.1 * w} seg={8} rot={[Math.PI / 2, 0, 0]} />
        <group position={[0, -L1, 0]} ref={set('knee')}>
          {[-1, 1].map((k) => <Bx key={k} s={[0.045 * w, L2 + 0.03, 0.012]} p={[0, -L2 / 2, k * 0.03 * w]} m={M.alu} rad={0.01} />)}
          <Cy r={0.014 * w} h={0.09 * w} rot={[Math.PI / 2, 0, 0]} m={M.steel} seg={10} />
          <group position={[0, -L2, 0]} ref={set('ankle')}>
            <Cy r={0.02 * w} h={0.09 * w} rot={[Math.PI / 2, 0, 0]} m={M.carbon} seg={12} />
            {foot && <>
              <Bx s={[0.2 * w, 0.03, 0.1 * w]} p={[0.03 * w, -0.04, 0]} m={shell} rad={0.012} />
              <Bx s={[0.21 * w, 0.014, 0.105 * w]} p={[0.03 * w, -0.066, 0]} m={M.rubber} rad={0.006} />
            </>}
          </group>
        </group>
      </group>
    </group>
  );
}
const apply = (rig: Rig | undefined, tx: number, ty: number, L1: number, L2: number, bend: 1 | -1) => {
  if (!rig?.hip || !rig.knee || !rig.ankle) return;
  const a = legAngles(tx, ty, L1, L2, bend);
  rig.hip.rotation.z = a.hip; rig.knee.rotation.z = a.knee; rig.ankle.rotation.z = a.ankle;
};
/** foot path for q in 0..1: planted and sliding back during stance (duty), then lifted forward in an arc */
function step(q: number, s: number, lift: number, duty = 0.58) {
  q = ((q % 1) + 1) % 1;
  if (q < duty) return { x: lerp(s, -s, q / duty), up: 0 };
  const u = (q - duty) / (1 - duty);
  return { x: lerp(-s, s, smooth(u)), up: Math.sin(Math.PI * u) * lift };
}
/** floor tick marks that slide back at the stance speed, so planted feet look planted; they shrink away near the edge of the floor disc */
function Treadmill({ v, ground, z = -0.5, sp = 0.4 }: { v: number; ground: number; z?: number; sp?: number }) {
  const half = Math.sqrt(ground * ground - z * z) - 0.05, n = Math.ceil((2 * half) / sp) + 1, ref = useRef<(Mesh | null)[]>([]);
  useFrame((s) => {
    const off = s.clock.elapsedTime * v;
    ref.current.forEach((m, i) => {
      if (!m) return;
      const span = n * sp, x = ((((i * sp - off) % span) + span) % span) - span / 2, k = clamp((half - Math.abs(x)) / 0.25);
      m.position.x = x; m.scale.set(k, 1, k);
    });
  });
  return <>{Array.from({ length: n }, (_, i) => <mesh key={i} ref={(m) => { ref.current[i] = m; }} position={[0, 0.004, z]} material={M.rubber}><boxGeometry args={[0.2, 0.008, 0.03]} /></mesh>)}</>;
}

export function Biped() {
  const root = useRef<Group>(null), torso = useRef<Group>(null), head = useRef<Group>(null), rig = useRef<Rig[]>([]);
  const L1 = 0.32, L2 = 0.32, P = 1.5, S = 0.11, HIP = 0.66, ANK = 0.08;
  useFrame((s) => {
    const φ = (s.clock.elapsedTime + 2) / P, sway = Math.sin(TAU * φ), bob = Math.cos(TAU * 2 * φ);
    const hipY = HIP + 0.012 * bob;
    root.current?.position.set(0, hipY, 0.03 * sway);
    if (torso.current) torso.current.rotation.set(-0.035 * sway, 0, 0.03 + 0.02 * Math.sin(TAU * 2 * φ)); // lean over the stance foot, slight forward lean
    if (head.current) head.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.7) * 0.35;
    [0, 1].forEach((i) => { const f = step(φ + i * 0.5, S, 0.09); apply(rig.current[i], f.x, -(hipY - ANK) + f.up, L1, L2, 1); });
  });
  return (
    <>
      <Treadmill v={(2 * S) / (0.58 * P)} ground={1.1} />
      <group ref={root} position={[0, HIP, 0]}>
        <Bx s={[0.2, 0.09, 0.4]} p={[0, 0.02, 0]} m={M.carbon} rad={0.025} />
        <Leg rig={rig} i={0} L1={L1} L2={L2} z={0.14} /><Leg rig={rig} i={1} L1={L1} L2={L2} z={-0.14} />
        <group ref={torso}>
          <Bx s={[0.26, 0.4, 0.42]} p={[0, 0.27, 0]} m={M.plaIndigo} rad={0.07} />
          <Bx s={[0.27, 0.08, 0.3]} p={[0.0, 0.38, 0]} m={M.plaWhite} rad={0.03} />
          <Bx s={[0.012, 0.16, 0.2]} p={[0.134, 0.26, 0]} m={M.carbon} rad={0.004} />
          <Ball r={0.012} p={[0.142, 0.3, 0.05]} m={M.ledGreen} /><Ball r={0.012} p={[0.142, 0.3, -0.05]} m={M.ledRed} />
          {[-1, 1].map((k) => (
            <group key={k} position={[0, 0.4, k * 0.27]}>
              <Servo p={[0, 0, 0]} k={0.8} r={[0, k < 0 ? Math.PI : 0, 0]} />
              <Bx s={[0.045, 0.28, 0.012]} p={[0, -0.16, k * 0.025]} m={M.plaIndigo} rad={0.01} />
              <Ball r={0.035} p={[0, -0.32, k * 0.025]} m={M.plaWhite} />
            </group>
          ))}
          <group position={[0, 0.5, 0]} ref={head}>
            <Cy r={0.035} h={0.06} p={[0, 0.03, 0]} m={M.alu} />
            <Bx s={[0.26, 0.2, 0.26]} p={[0, 0.16, 0]} m={M.plaWhite} rad={0.07} />
            <Bx s={[0.02, 0.07, 0.19]} p={[0.126, 0.17, 0]} m={M.glass} rad={0.01} />
            <Ball r={0.018} p={[0.138, 0.17, 0.05]} m={M.eye} /><Ball r={0.018} p={[0.138, 0.17, -0.05]} m={M.eye} />
          </group>
          <Cable pts={[[-0.14, 0.4, 0.1], [-0.18, 0.2, 0.18], [-0.1, 0.05, 0.14]]} r={0.008} />
        </group>
      </group>
    </>
  );
}

export function Quadruped() {
  const root = useRef<Group>(null), head = useRef<Group>(null), rig = useRef<Rig[]>([]);
  const L1 = 0.3, L2 = 0.3, P = 0.9, S = 0.12, HIP = 0.56, ANK = 0.08;
  const hips: [number, number, 1 | -1][] = [[0.42, 0.25, -1], [0.42, -0.25, -1], [-0.42, 0.25, 1], [-0.42, -0.25, 1]];
  useFrame((s) => {
    const φ = (s.clock.elapsedTime + 2) / P, bob = Math.cos(TAU * 2 * φ), sway = Math.sin(TAU * φ);
    const hipY = HIP + 0.012 * bob;
    root.current?.position.set(0, hipY, 0.02 * sway);
    root.current?.rotation.set(0.04 * sway, 0, 0.015 * Math.sin(TAU * 2 * φ));
    if (head.current) head.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.8) * 0.4;
    hips.forEach(([, , bend], i) => { const f = step(φ + (i === 0 || i === 3 ? 0 : 0.5), S, 0.08, 0.6); apply(rig.current[i], f.x, -(hipY - ANK) + f.up, L1, L2, bend); });
  });
  return (
    <>
      <Treadmill v={(2 * S) / (0.6 * P)} ground={1.3} z={-0.6} />
      <group ref={root} position={[0, HIP, 0]}>
        <Bx s={[1.0, 0.2, 0.34]} p={[0, 0.05, 0]} m={M.plaIndigo} rad={0.07} />
        <Bx s={[0.9, 0.04, 0.3]} p={[0, 0.17, 0]} m={M.plaWhite} rad={0.02} />
        <Bx s={[0.3, 0.05, 0.18]} p={[-0.1, 0.2, 0]} m={M.pcb} rad={0.01} />
        <Bx s={[0.3, 0.1, 0.16]} p={[0.0, -0.06, 0]} m={M.lipo} rad={0.015} />
        <Cable pts={[[-0.3, 0.2, 0.08], [-0.1, 0.27, 0.12], [0.2, 0.2, 0.1], [0.4, 0.12, 0.12]]} r={0.01} m={M.red} />
        {hips.map(([x, z, bend], i) => <Leg key={i} rig={rig} i={i} L1={L1} L2={L2} x={x} z={z * 0.78} w={1} shell={bend < 0 ? M.plaWhite : M.plaIndigo} />)}
        <group position={[0.58, 0.1, 0]} ref={head}>
          <Bx s={[0.2, 0.14, 0.2]} p={[0, 0.03, 0]} m={M.plaWhite} rad={0.05} />
          <Cy r={0.045} h={0.05} p={[0.1, 0.05, 0]} rot={[0, 0, Math.PI / 2]} m={M.alu} seg={24} />
          <Cy r={0.034} h={0.01} p={[0.128, 0.05, 0]} rot={[0, 0, Math.PI / 2]} m={M.glass} seg={24} />
          <Ball r={0.012} p={[0.1, 0.1, 0.07]} m={M.ledGreen} />
        </group>
      </group>
    </>
  );
}

// ---------- pick-and-place arm ----------
// the wrist goes to [base yaw, reach, height, jaw open 0..1] in turn (two-link IK), the gripper hangs straight down,
// and the block rides between the jaws while they are closed. The cycle goes A->B then B->A, so the block never jumps.
const AL1 = 1, AL2 = 0.9, SHOULDER_Y = 0.2, GRIP = 0.22, BLOCK = 0.16, REACH = 1.1, A = 0.9;
const pick = (from: number, to: number): [number, number, number, number][] => [
  [from, REACH, 0.8, 1], [from, REACH, BLOCK / 2 + GRIP, 1], [from, REACH, BLOCK / 2 + GRIP, 0], [from, REACH, 0.8, 0],
  [to, REACH, 0.8, 0], [to, REACH, BLOCK / 2 + GRIP, 0], [to, REACH, BLOCK / 2 + GRIP, 1], [to, REACH, 0.8, 1],
];
const POSES = [...pick(A, -A), ...pick(-A, A)];
function ik(r: number, h: number) {
  const dx = r, dy = h - SHOULDER_Y, d = Math.min(Math.hypot(dx, dy), AL1 + AL2 - 1e-3);
  const beta = Math.atan2(dy, dx) + Math.acos((AL1 * AL1 + d * d - AL2 * AL2) / (2 * AL1 * d));
  const ex = AL1 * Math.cos(beta), ey = AL1 * Math.sin(beta), phi = Math.atan2(dy - ey, dx - ex);
  return { shoulder: beta - Math.PI / 2, elbow: phi - beta + Math.PI / 2, wrist: -phi };
}
export function Arm() {
  const base = useRef<Group>(null), sh = useRef<Group>(null), el = useRef<Group>(null), hand = useRef<Group>(null), jaw1 = useRef<Group>(null), jaw2 = useRef<Group>(null), cube = useRef<Mesh>(null);
  const v = useRef(new Vector3());
  useFrame((s) => {
    const k = (s.clock.elapsedTime * 0.8 + 1) % POSES.length, i = Math.floor(k), f = smoother(clamp((k - i) * 1.5));
    const a = POSES[i], b = POSES[(i + 1) % POSES.length];
    const p = a.map((x, j) => x + (b[j] - x) * f);
    const j = ik(p[1], p[2]);
    if (base.current) base.current.rotation.y = p[0];
    if (sh.current) sh.current.rotation.z = j.shoulder;
    if (el.current) el.current.rotation.z = j.elbow;
    if (hand.current) hand.current.rotation.z = j.wrist;
    const open = BLOCK / 2 + 0.012 + p[3] * 0.08;
    jaw1.current?.position.setZ(open); jaw2.current?.position.setZ(-open);
    if (cube.current && hand.current) {
      const half = k < 8 ? 0 : 1, km = k % 8, start = half ? -A : A;
      if (km >= 2 && km < 5) { hand.current.getWorldPosition(v.current); cube.current.position.copy(v.current); cube.current.position.y -= GRIP; }
      else { const yaw = km < 2 ? start : -start; cube.current.position.set(Math.cos(yaw) * REACH, BLOCK / 2, -Math.sin(yaw) * REACH); }
    }
  });
  const marks = [A, -A].map((y) => [Math.cos(y) * REACH, 0.004, -Math.sin(y) * REACH] as V3);
  return (
    <>
      {marks.map((q, i) => <mesh key={i} position={q} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.12, 0.15, 32]} /><meshBasicMaterial color="#e24a3b" transparent opacity={0.55} /></mesh>)}
      <Cy r={0.46} h={0.1} p={[0, 0.05, 0]} m={M.carbon} seg={40} />
      <Cy r={0.4} h={0.03} p={[0, 0.11, 0]} m={M.alu} seg={40} />
      <Studs pts={Array.from({ length: 6 }, (_, i) => [Math.cos((i * TAU) / 6) * 0.34, 0.13, Math.sin((i * TAU) / 6) * 0.34] as V3)} r={0.016} h={0.014} seg={6} />
      <group ref={base} position={[0, SHOULDER_Y - 0.06, 0]}>
        <Cy r={0.2} h={0.1} p={[0, 0.03, 0]} m={M.plaWhite} seg={32} />
        <Bx s={[0.34, 0.26, 0.36]} p={[0, 0.17, 0]} m={M.plaIndigo} rad={0.04} />
        <Servo p={[0, 0.06, 0.0]} k={2.6} r={[0, 0, 0]} />
        <group ref={sh} position={[0, 0.06, 0]}>
          {[-1, 1].map((k) => <Bx key={k} s={[0.13, AL1 + 0.12, 0.025]} p={[0, AL1 / 2 - 0.02, k * 0.15]} m={M.plaWhite} rad={0.05} />)}
          <Cy r={0.05} h={0.34} rot={[Math.PI / 2, 0, 0]} m={M.steel} seg={16} />
          <Bx s={[0.06, 0.4, 0.24]} p={[0, 0.5, 0]} m={M.plaIndigo} rad={0.02} />
          <group position={[0, AL1, 0]} ref={el}>
            <Servo p={[0, -0.02, 0]} k={2.0} />
            {[-1, 1].map((k) => <Bx key={k} s={[AL2 + 0.1, 0.1, 0.022]} p={[AL2 / 2, 0, k * 0.12]} m={M.petgOrange} rad={0.04} />)}
            <Cable pts={[[0.1, 0.07, 0.17], [AL2 * 0.5, 0.2, 0.17], [AL2 - 0.1, 0.07, 0.12]]} r={0.012} />
            <group position={[AL2, 0, 0]} ref={hand}>
              <Servo p={[0.0, 0.0, 0]} k={1.6} r={[0, 0, 0]} />
              <Bx s={[0.12, 0.1, 0.4]} p={[0, -0.1, 0]} m={M.carbon} rad={0.02} />
              <Bx s={[0.1, 0.05, 0.3]} p={[0, -0.16, 0]} m={M.alu} rad={0.01} />
              {[[jaw1, 1], [jaw2, -1]].map(([r, k]) => (
                <group key={k as number} ref={r as MutableRefObject<Group | null>} position={[0, -GRIP, (k as number) * 0.1]}>
                  <Bx s={[0.07, 0.2, 0.025]} p={[0, 0.0, 0]} m={M.plaWhite} rad={0.01} />
                  <Bx s={[0.065, 0.12, 0.012]} p={[0, -0.04, -(k as number) * 0.015]} m={M.rubber} rad={0.004} />
                </group>
              ))}
            </group>
          </group>
        </group>
      </group>
      <mesh ref={cube} material={M.red}><boxGeometry args={[BLOCK, BLOCK, BLOCK]} /></mesh>
    </>
  );
}

// ---------- hand ----------
// palm facing +Z; four fingers of 3 links and a thumb; links bend about X (forward), staggered, around a ball
const SEG = [0.26, 0.2, 0.16], BEND = [0.95, 1.1, 0.8];
function Finger({ x, y, delay = 0, scale = 1, rotZ = 0, thumb = false }: { x: number; y: number; delay?: number; scale?: number; rotZ?: number; thumb?: boolean }) {
  const g = useRef<Group[]>([]);
  useFrame((s) => {
    const c = grip(s.clock.elapsedTime, delay);
    g.current.forEach((n, i) => { if (n) n.rotation.x = c * BEND[i] * (thumb ? 0.8 : 1); });
  });
  const seg = (i: number): React.ReactNode => {
    const len = SEG[i] * scale;
    return (
      <group ref={(n) => { if (n) g.current[i] = n; }} position={[0, i === 0 ? 0 : SEG[i - 1] * scale, 0]} key={i}>
        <Cy r={0.052} h={0.11} rot={[0, 0, Math.PI / 2]} m={M.steel} seg={14} />
        <Bx s={[0.092, len - 0.012, 0.09]} p={[0, len / 2, 0]} m={i === 2 ? M.plaWhite : M.plaIndigo} rad={0.022} />
        <Cy r={0.005} h={len - 0.04} p={[0, len / 2, 0.048]} m={M.strap} seg={6} />
        {i === 2 && <Bx s={[0.086, len * 0.7, 0.02]} p={[0, len * 0.55, 0.05]} m={M.rubber} rad={0.008} />}
        {i < 2 && seg(i + 1)}
      </group>
    );
  };
  return <group position={[x, y, 0]} rotation={[0, 0, rotZ]}>{seg(0)}</group>;
}
const grip = (t: number, delay = 0) => {
  const k = ((((t + 1.6) / 5 - delay) % 1) + 1) % 1;
  return k < 0.35 ? smoother(k / 0.35) : k < 0.6 ? 1 : k < 0.9 ? 1 - smoother((k - 0.6) / 0.3) : 0;
};
export function Hand() {
  // forearm: a printed shell, oval in section and tapering to the wrist, with an open bay that shows the finger servos
  const arm = useDisposable(() => new LatheGeometry([[0, -0.32], [0.1, -0.32], [0.125, -0.24], [0.14, -0.05], [0.13, 0.15], [0.11, 0.3], [0.1, 0.36], [0, 0.36]].map(([x, y]) => new Vector2(x, y)), 32), []);
  const ball = useRef<Group>(null);
  useFrame((s) => {
    const c = grip(s.clock.elapsedTime, 0.012), b = ball.current; if (!b) return;
    b.scale.set(1.3 * (1 + 0.03 * c), 1.3 * (1 - 0.05 * c), 1.3 * (1 + 0.03 * c)); b.rotation.y = s.clock.elapsedTime * 0.3; b.position.z = 0.29 - 0.02 * c;
  });
  return (
    <group>
      <mesh geometry={arm} material={M.plaWhite} position={[0, 0.0, -0.02]} scale={[1, 1, 0.72]} />
      <Bx s={[0.17, 0.36, 0.03]} p={[0, -0.02, 0.07]} m={M.carbon} rad={0.012} />
      <Servo p={[0, 0.08, 0.1]} k={0.95} /><Servo p={[0, -0.12, 0.1]} k={0.95} />
      {[-0.05, -0.017, 0.017, 0.05].map((x) => <Cy key={x} r={0.0035} h={0.3} p={[x, 0.27, 0.105]} m={M.strap} seg={5} />)}
      <Cable pts={[[0.11, -0.32, 0.0], [0.13, -0.05, 0.04], [0.08, 0.3, 0.05]]} r={0.01} />
      <Cy r={0.045} h={0.4} p={[0, 0.38, 0]} rot={[0, 0, Math.PI / 2]} m={M.steel} seg={20} />
      <Bx s={[0.3, 0.08, 0.13]} p={[0, 0.4, 0]} m={M.plaIndigo} rad={0.035} />
      <Bx s={[0.5, 0.52, 0.14]} p={[0, 0.65, 0]} m={M.plaIndigo} rad={0.06} />
      <Bx s={[0.42, 0.36, 0.02]} p={[0, 0.66, 0.08]} m={M.rubber} rad={0.04} />
      <Studs pts={[[-0.19, 0.86, 0.075], [0.19, 0.86, 0.075], [-0.19, 0.44, 0.075], [0.19, 0.44, 0.075]]} r={0.014} h={0.014} seg={8} rot={[Math.PI / 2, 0, 0]} m={M.steel} />
      {[-0.18, -0.06, 0.06, 0.18].map((x, i) => <Finger key={x} x={x} y={0.9} delay={i * 0.012} scale={i === 0 || i === 3 ? 0.88 : 1} />)}
      <Finger x={-0.28} y={0.55} delay={0.03} scale={0.8} rotZ={0.8} thumb />
      {/* a cricket ball: leather with a raised stitched seam */}
      <group ref={ball} position={[0, 0.97, 0.29]} scale={1.3}>
        <mesh material={M.leather}><sphereGeometry args={[0.1, 40, 28]} /></mesh>
        <mesh material={M.seam} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.1, 0.007, 8, 64]} /></mesh>
        {[-1, 1].map((k) => <mesh key={k} material={M.strap} rotation={[0, Math.PI / 2, 0]} position={[k * 0.012, 0, 0]}><torusGeometry args={[0.0995, 0.0018, 4, 64]} /></mesh>)}
      </group>
    </group>
  );
}

// ---------- rover ----------
export function Rover() {
  const root = useRef<Group>(null), wheels = useRef<(Group | null)[]>([]);
  useFrame((s) => {
    const a = s.clock.elapsedTime * 0.6 + 1;
    if (root.current) { root.current.position.set(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3); root.current.rotation.set(0.0, -a - Math.PI / 2 + Math.PI, 0); root.current.rotation.x = 0.02; }
    wheels.current.forEach((w) => { if (w) w.rotation.z = -s.clock.elapsedTime * 1.2; /* rolls without skidding: 0.6 rad/s on a 0.3 circle, wheel radius 0.155 */ });
  });
  const ws: V3[] = [[-0.3, 0.15, -0.3], [-0.3, 0.15, 0.3], [0.3, 0.15, -0.3], [0.3, 0.15, 0.3]];
  return (
    <group ref={root} name={FOLLOW}>
      <Bx s={[0.84, 0.025, 0.4]} p={[0, 0.17, 0]} m={M.plaWhite} rad={0.03} />
      <Bx s={[0.5, 0.02, 0.34]} p={[-0.06, 0.3, 0]} m={M.plaIndigo} rad={0.03} />
      <Studs pts={[[0.15, 0.235, 0.14], [0.15, 0.235, -0.14], [-0.27, 0.235, 0.14], [-0.27, 0.235, -0.14]]} r={0.012} h={0.13} seg={10} m={M.petgOrange} />
      <Bx s={[0.3, 0.07, 0.14]} p={[-0.05, 0.22, 0]} m={M.lipo} rad={0.012} />
      <Bx s={[0.2, 0.012, 0.15]} p={[-0.05, 0.316, 0]} m={M.pcb} rad={0.01} />
      <Bx s={[0.14, 0.012, 0.014]} p={[-0.05, 0.328, 0.05]} m={M.black} /><Bx s={[0.14, 0.012, 0.014]} p={[-0.05, 0.328, -0.05]} m={M.black} />
      <Bx s={[0.05, 0.08, 0.16]} p={[0.42, 0.22, 0]} m={M.pcb} rad={0.005} />
      {[-1, 1].map((k) => <group key={k}><Cy r={0.034} h={0.04} p={[0.46, 0.22, k * 0.045]} rot={[0, 0, Math.PI / 2]} m={M.alu} seg={20} /><Cy r={0.026} h={0.006} p={[0.484, 0.22, k * 0.045]} rot={[0, 0, Math.PI / 2]} m={M.black} seg={20} /></group>)}
      <Ball r={0.014} p={[0.4, 0.31, 0.12]} m={M.ledGreen} />
      <Cable pts={[[-0.2, 0.22, 0.05], [-0.25, 0.3, 0.12], [-0.12, 0.32, 0.05]]} r={0.008} m={M.red} />
      {ws.map((q, i) => (
        <group key={i}>
          <Cy r={0.036} h={0.14} p={[q[0], q[1], q[2] * 0.62]} rot={[Math.PI / 2, 0, 0]} m={M.alu} seg={20} />
          <group ref={(g) => { wheels.current[i] = g; }} position={[q[0], q[1], q[2] * 1.12]}>
            <mesh material={M.rubber}><torusGeometry args={[0.115, 0.04, 12, 28]} /></mesh>
            <Cy r={0.085} h={0.07} rot={[Math.PI / 2, 0, 0]} m={M.plaIndigo} seg={20} />
            {[0, 1, 2, 3, 4].map((k) => <Bx key={k} s={[0.21, 0.025, 0.05]} r={[0, 0, (k * TAU) / 5]} m={M.plaIndigo} rad={0.008} />)}
            <Cy r={0.02} h={0.08} rot={[Math.PI / 2, 0, 0]} m={M.steel} seg={6} />
            <Ball r={0.016} p={[0.125, 0, 0.0]} m={M.red} />
          </group>
        </group>
      ))}
    </group>
  );
}

// ---------- desk pet ----------
export function Pet() {
  const root = useRef<Group>(null), tail = useRef<Group>(null), head = useRef<Group>(null), ears = useRef<(Group | null)[]>([]), eyes = useRef<(Mesh | null)[]>([]);
  useFrame((s) => {
    const t = s.clock.elapsedTime + 1;
    root.current?.position.set(0, 0.34 + Math.sin(t * 2.2) * 0.012, 0);
    if (tail.current) tail.current.rotation.y = Math.sin(t * 9) * 0.55;
    if (head.current) { head.current.rotation.set(0, Math.sin(t * 1.1) * 0.5, Math.sin(t * 0.8) * 0.08 + 0.04); }
    ears.current.forEach((e, i) => { if (e) e.rotation.x = (i ? 1 : -1) * (0.25 + Math.sin(t * 3 + i) * 0.12); });
    const bl = (t % 3.2) < 0.14 ? 0.1 : 1;
    eyes.current.forEach((e) => e?.scale.set(1, bl, 1));
  });
  return (
    <group ref={root} position={[0, 0.34, 0]}>
      <Bx s={[0.76, 0.42, 0.5]} p={[0, 0.0, 0]} m={M.plaWhite} rad={0.16} />
      <Bx s={[0.5, 0.06, 0.42]} p={[0, 0.2, 0]} m={M.plaIndigo} rad={0.025} />
      <Studs pts={[[0.15, 0.24, 0.12], [-0.15, 0.24, 0.12], [0.15, 0.24, -0.12], [-0.15, 0.24, -0.12]]} r={0.014} h={0.014} seg={6} />
      <group ref={head} position={[0.42, 0.22, 0]}>
        <Bx s={[0.42, 0.36, 0.46]} p={[0.03, 0.06, 0]} m={M.plaIndigo} rad={0.12} />
        <Bx s={[0.02, 0.2, 0.34]} p={[0.235, 0.07, 0]} m={M.glass} rad={0.03} />
        {[-1, 1].map((k, i) => (
          <group key={k}>
            <mesh ref={(m) => { eyes.current[i] = m; }} position={[0.248, 0.09, k * 0.09]} material={M.eye}><sphereGeometry args={[0.04, 14, 10]} /></mesh>
            <group ref={(g) => { ears.current[i] = g; }} position={[-0.02, 0.2, k * 0.14]}><Cy r={0.07} h={0.2} p={[0, 0.1, 0]} top={0.02} m={M.plaWhite} seg={16} /></group>
          </group>
        ))}
        <Ball r={0.02} p={[0.245, 0.0, 0]} m={M.black} />
      </group>
      <group ref={tail} position={[-0.38, 0.08, 0]}><Cy r={0.025} h={0.3} p={[-0.14, 0.04, 0]} rot={[0, 0, Math.PI / 2 - 0.4]} top={0.012} m={M.plaIndigo} /><Ball r={0.03} p={[-0.3, 0.13, 0]} m={M.plaWhite} /></group>
      {[[-0.26, -0.2], [-0.26, 0.2], [0.26, -0.2], [0.26, 0.2]].map(([x, z], i) => (
        <group key={i}>
          <Bx s={[0.12, 0.16, 0.12]} p={[x, -0.26, z]} m={M.plaIndigo} rad={0.04} />
          <Bx s={[0.15, 0.04, 0.14]} p={[x + 0.02, -0.36, z]} m={M.rubber} rad={0.018} />
          <Servo p={[x, -0.18, z * 1.18]} k={0.5} r={[0, z < 0 ? Math.PI : 0, 0]} />
        </group>
      ))}
    </group>
  );
}
