'use client';
// Procedural animations for /drones and /robotics ("Play demo"). Primitives only, no assets. This is an ANIMATION, not a physics result.
// Loaded through next/dynamic from HobbyDemo only after a tap, so three never reaches the first load of those routes.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3, type Group, type Mesh } from 'three';
import SafeCanvas from './WebGLCanvas';

export type { DemoId } from '@/lib/dronesRobotics';
import type { DemoId } from '@/lib/dronesRobotics';

const C = { body: '#4f46e5', dark: '#64748b', accent: '#f59e0b', light: '#e5e7eb' };
const mat = (color: string) => <meshStandardMaterial color={color} roughness={0.6} metalness={0.1} />;
const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

// ----- drones: takeoff, a small figure-eight leaning into the motion, landing, on a 10 s cycle -----
function flight(t: number) {
  const c = t % 10;
  const lift = c < 1.5 ? smooth(c / 1.5) : c > 8.5 ? 1 - smooth((c - 8.5) / 1.5) : 1;
  const run = c >= 2 && c <= 8 ? (c - 2) / 6 : 0, a = run * Math.PI * 2, da = (Math.PI * 2) / 6;
  const vx = run ? Math.cos(a) * 0.35 * da : 0, vz = run ? Math.cos(2 * a) * 0.4 * da : 0;
  return { y: 0.06 + lift * 0.5, x: Math.sin(a) * 0.35, z: Math.sin(2 * a) * 0.2, spin: 5 + 45 * lift, pitch: vz * 0.5, roll: -vx * 0.5 };
}

function Multirotor({ arms, duct }: { arms: number; duct?: boolean }) {
  const root = useRef<Group>(null);
  const props = useRef<(Group | null)[]>([]);
  const R = arms === 6 ? 0.75 : arms === 3 ? 0.6 : 0.62;
  const base = arms === 4 ? Math.PI / 4 : arms === 3 ? Math.PI / 2 : 0;
  useFrame((s, dt) => {
    const f = flight(s.clock.elapsedTime);
    if (root.current) { root.current.position.set(f.x, f.y, f.z); root.current.rotation.set(f.pitch, 0, f.roll); }
    props.current.forEach((p, i) => { if (p) p.rotation.y += dt * f.spin * (i % 2 ? 1 : -1); });
  });
  return (
    <group ref={root}>
      <mesh><cylinderGeometry args={[0.22, 0.22, 0.1, 24]} />{mat(C.body)}</mesh>
      <mesh position={[0.2, 0.08, 0]}><boxGeometry args={[0.12, 0.08, 0.1]} />{mat(C.accent)}</mesh>
      {Array.from({ length: arms }, (_, i) => {
        const a = base + (Math.PI * 2 * i) / arms;
        return (
          <group key={i} rotation={[0, -a, 0]}>
            <mesh position={[R / 2, 0, 0]}><boxGeometry args={[R, 0.04, 0.06]} />{mat(C.dark)}</mesh>
            <group position={[R, 0.04, 0]}>
              <mesh><cylinderGeometry args={[0.05, 0.05, 0.06, 16]} />{mat(C.accent)}</mesh>
              {duct && <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.22, 0.03, 8, 28]} />{mat(C.dark)}</mesh>}
              <group ref={(g) => { props.current[i] = g; }} position={[0, 0.05, 0]}>
                <mesh><boxGeometry args={[0.4, 0.008, 0.035]} />{mat(C.light)}</mesh>
              </group>
            </group>
          </group>
        );
      })}
    </group>
  );
}

// nose is +X; yaw keeps it on the tangent of the circle, and the YXZ order makes the bank a roll about the fuselage
function Plane() {
  const root = useRef<Group>(null);
  const prop = useRef<Group>(null);
  useFrame((s, dt) => {
    const a = s.clock.elapsedTime * 0.6;
    if (root.current) {
      root.current.position.set(Math.cos(a) * 0.9, 1 + Math.sin(a * 2) * 0.08, Math.sin(a) * 0.9);
      root.current.rotation.order = 'YXZ';
      root.current.rotation.set(0.35, -a - Math.PI / 2, 0);
    }
    if (prop.current) prop.current.rotation.x += dt * 40;
  });
  return (
    <group ref={root} scale={1.3}>
      <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.04, 0.9, 16]} />{mat(C.body)}</mesh>
      <mesh><boxGeometry args={[0.18, 0.015, 1.5]} />{mat(C.light)}</mesh>
      <mesh position={[-0.4, 0.05, 0]}><boxGeometry args={[0.12, 0.012, 0.5]} />{mat(C.light)}</mesh>
      <mesh position={[-0.4, 0.12, 0]}><boxGeometry args={[0.12, 0.2, 0.012]} />{mat(C.light)}</mesh>
      <group ref={prop} position={[0.47, 0, 0]}><mesh><boxGeometry args={[0.01, 0.4, 0.03]} />{mat(C.dark)}</mesh></group>
    </group>
  );
}

// ----- robots -----
function Walker({ legs }: { legs: 2 | 4 }) {
  const root = useRef<Group>(null);
  const L = useRef<(Group | null)[]>([]);
  useFrame((s) => {
    const t = s.clock.elapsedTime * 3.2;
    L.current.forEach((g, i) => {
      if (!g) return;
      const ph = t + (legs === 2 ? i * Math.PI : (i === 0 || i === 3 ? 0 : Math.PI)); // diagonal pairs for four legs
      g.rotation.z = Math.sin(ph) * 0.5;
      (g.children[1] as Group).rotation.z = Math.max(0, -Math.cos(ph)) * 0.9;
    });
    if (root.current) root.current.position.y = 1.05 + Math.abs(Math.sin(t)) * 0.04;
  });
  const pos: [number, number][] = legs === 2 ? [[0, -0.2], [0, 0.2]] : [[0.45, -0.22], [0.45, 0.22], [-0.45, -0.22], [-0.45, 0.22]];
  return (
    <group ref={root} position={[0, 1.05, 0]}>
      <mesh position={[0, 0.1, 0]}><boxGeometry args={legs === 2 ? [0.4, 0.6, 0.5] : [1.1, 0.25, 0.6]} />{mat(C.accent)}</mesh>
      {legs === 2 && <mesh position={[0, 0.6, 0]}><boxGeometry args={[0.3, 0.3, 0.3]} />{mat(C.body)}</mesh>}
      {legs === 4 && <mesh position={[0.68, 0.22, 0]}><boxGeometry args={[0.3, 0.25, 0.3]} />{mat(C.body)}</mesh>}
      {pos.map(([x, z], i) => (
        <group key={i} ref={(g) => { L.current[i] = g; }} position={[x, 0, z]}>
          <mesh position={[0, -0.25, 0]}><boxGeometry args={[0.1, 0.5, 0.1]} />{mat(C.body)}</mesh>
          <group position={[0, -0.5, 0]}><mesh position={[0, -0.25, 0]}><boxGeometry args={[0.08, 0.5, 0.08]} />{mat(C.dark)}</mesh></group>
        </group>
      ))}
    </group>
  );
}

// pick-and-place: the wrist goes to [base yaw, reach, height, jaw open 0..1] in turn (two-link IK), the gripper hangs straight down,
// and the block rides between the jaws while they are closed. The cycle goes A->B then B->A, so the block never jumps.
const L1 = 1, L2 = 0.9, SHOULDER_Y = 0.2, GRIP = 0.22, BLOCK = 0.16, REACH = 1.1, A = 0.9;
const pick = (from: number, to: number): [number, number, number, number][] => [
  [from, REACH, 0.8, 1], [from, REACH, BLOCK / 2 + GRIP, 1], [from, REACH, BLOCK / 2 + GRIP, 0], [from, REACH, 0.8, 0],
  [to, REACH, 0.8, 0], [to, REACH, BLOCK / 2 + GRIP, 0], [to, REACH, BLOCK / 2 + GRIP, 1], [to, REACH, 0.8, 1],
];
const POSES = [...pick(A, -A), ...pick(-A, A)];
function ik(r: number, h: number) {
  const dx = r, dy = h - SHOULDER_Y, d = Math.min(Math.hypot(dx, dy), L1 + L2 - 1e-3);
  const beta = Math.atan2(dy, dx) + Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)); // upper arm angle from +X, elbow up
  const ex = L1 * Math.cos(beta), ey = L1 * Math.sin(beta), phi = Math.atan2(dy - ey, dx - ex);
  return { shoulder: beta - Math.PI / 2, elbow: phi - beta + Math.PI / 2, wrist: -phi };
}
function Arm() {
  const base = useRef<Group>(null), sh = useRef<Group>(null), el = useRef<Group>(null), hand = useRef<Group>(null), jaw1 = useRef<Mesh>(null), jaw2 = useRef<Mesh>(null), cube = useRef<Mesh>(null);
  const v = useRef(new Vector3());
  useFrame((s) => {
    const k = (s.clock.elapsedTime * 0.8) % POSES.length, i = Math.floor(k), f = smooth(clamp01((k - i) * 1.6));
    const a = POSES[i], b = POSES[(i + 1) % POSES.length];
    const p = a.map((x, j) => x + (b[j] - x) * f);
    const j = ik(p[1], p[2]);
    if (base.current) base.current.rotation.y = p[0];
    if (sh.current) sh.current.rotation.z = j.shoulder;
    if (el.current) el.current.rotation.z = j.elbow;
    if (hand.current) hand.current.rotation.z = j.wrist;
    const open = BLOCK / 2 + 0.01 + p[3] * 0.08;
    if (jaw1.current && jaw2.current) { jaw1.current.position.z = open; jaw2.current.position.z = -open; }
    if (cube.current && hand.current) {
      const half = k < 8 ? 0 : 1, km = k % 8, start = half ? -A : A;
      if (km >= 2 && km < 5) { hand.current.getWorldPosition(v.current); cube.current.position.copy(v.current); cube.current.position.y -= GRIP; }
      else { const yaw = km < 2 ? start : -start; cube.current.position.set(Math.cos(yaw) * REACH, BLOCK / 2, -Math.sin(yaw) * REACH); }
    }
  });
  return (
    <>
      <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.35, 0.4, 0.2, 24]} />{mat(C.dark)}</mesh>
      <group ref={base} position={[0, SHOULDER_Y, 0]}>
        <group ref={sh}>
          <mesh position={[0, L1 / 2, 0]}><boxGeometry args={[0.14, L1, 0.14]} />{mat(C.body)}</mesh>
          <group position={[0, L1, 0]}>
            <group ref={el}>
              <mesh position={[L2 / 2, 0, 0]}><boxGeometry args={[L2, 0.12, 0.12]} />{mat(C.accent)}</mesh>
              <group ref={hand} position={[L2, 0, 0]}>
                <mesh position={[0, -0.07, 0]}><boxGeometry args={[0.1, 0.1, 0.4]} />{mat(C.dark)}</mesh>
                <mesh ref={jaw1} position={[0, -GRIP, 0.1]}><boxGeometry args={[0.06, 0.18, 0.02]} />{mat(C.light)}</mesh>
                <mesh ref={jaw2} position={[0, -GRIP, -0.1]}><boxGeometry args={[0.06, 0.18, 0.02]} />{mat(C.light)}</mesh>
              </group>
            </group>
          </group>
        </group>
      </group>
      <mesh ref={cube}><boxGeometry args={[BLOCK, BLOCK, BLOCK]} />{mat('#ef4444')}</mesh>
    </>
  );
}

// hand: a palm facing +Z, four fingers of 3 nested links and a thumb; all curl forward (about X) around the ball, open, repeat
const SEG = [0.26, 0.2, 0.16], BEND = [0.8, 0.9, 0.8];
function Finger({ x, y, curl, scale = 1, rotZ = 0 }: { x: number; y: number; curl: React.MutableRefObject<number>; scale?: number; rotZ?: number }) {
  const g = useRef<Group[]>([]);
  useFrame(() => g.current.forEach((n, i) => { if (n) n.rotation.x = curl.current * BEND[i]; }));
  const seg = (i: number): React.ReactNode => (
    <group ref={(n) => { if (n) g.current[i] = n; }} position={[0, i === 0 ? 0 : SEG[i - 1] * scale, 0]} key={i}>
      <mesh position={[0, (SEG[i] * scale) / 2, 0]}><boxGeometry args={[0.1, SEG[i] * scale - 0.01, 0.09]} />{mat(i === 2 ? C.accent : C.body)}</mesh>
      {i < 2 && seg(i + 1)}
    </group>
  );
  return <group position={[x, y, 0]} rotation={[0, 0, rotZ]}>{seg(0)}</group>;
}
function Hand() {
  const curl = useRef(0);
  useFrame((s) => { const k = (s.clock.elapsedTime % 5) / 5; curl.current = k < 0.35 ? smooth(k / 0.35) : k < 0.6 ? 1 : k < 0.9 ? 1 - smooth((k - 0.6) / 0.3) : 0; });
  return (
    <group>
      <mesh position={[0, 0.33, 0]}><boxGeometry args={[0.22, 0.16, 0.1]} />{mat(C.dark)}</mesh>
      <mesh position={[0, 0.65, 0]}><boxGeometry args={[0.5, 0.5, 0.12]} />{mat(C.dark)}</mesh>
      {[-0.18, -0.06, 0.06, 0.18].map((x, i) => <Finger key={x} x={x} y={0.9} curl={curl} scale={i === 0 || i === 3 ? 0.88 : 1} />)}
      <Finger x={-0.27} y={0.5} curl={curl} scale={0.8} rotZ={0.8} />
      <mesh position={[0, 0.93, 0.24]}><sphereGeometry args={[0.1, 24, 16]} />{mat('#ef4444')}</mesh>
    </group>
  );
}

function Rover() {
  const root = useRef<Group>(null);
  const wheels = useRef<(Mesh | null)[]>([]);
  useFrame((s) => {
    const a = s.clock.elapsedTime * 0.6;
    if (root.current) { root.current.position.set(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9); root.current.rotation.y = -a - Math.PI / 2; }
    wheels.current.forEach((w) => { if (w) w.rotation.y = -s.clock.elapsedTime * 3.6; }); // spin about the axle (the cylinder's own Y)
  });
  return (
    <group ref={root}>
      <mesh position={[0, 0.22, 0]}><boxGeometry args={[0.8, 0.12, 0.5]} />{mat(C.body)}</mesh>
      <mesh position={[0.2, 0.35, 0]}><boxGeometry args={[0.25, 0.14, 0.3]} />{mat(C.accent)}</mesh>
      {[[-0.3, -0.3], [-0.3, 0.3], [0.3, -0.3], [0.3, 0.3]].map(([x, z], i) => (
        <mesh key={i} ref={(m) => { wheels.current[i] = m; }} position={[x, 0.15, z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.15, 0.15, 0.1, 20]} />{mat(C.dark)}
          {[-0.051, 0.051].map((y) => <mesh key={y} position={[0, y, 0]}><boxGeometry args={[0.24, 0.005, 0.05]} />{mat(C.light)}</mesh>)}
        </mesh>
      ))}
    </group>
  );
}

function Pet() {
  const root = useRef<Group>(null), tail = useRef<Group>(null), head = useRef<Group>(null);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (root.current) root.current.position.y = 0.45 + Math.abs(Math.sin(t * 2.2)) * 0.06;
    if (tail.current) tail.current.rotation.y = Math.sin(t * 9) * 0.6;
    if (head.current) head.current.rotation.y = Math.sin(t * 1.1) * 0.5;
  });
  return (
    <group ref={root} position={[0, 0.45, 0]}>
      <mesh><boxGeometry args={[0.8, 0.5, 0.5]} />{mat(C.accent)}</mesh>
      <group ref={head} position={[0.5, 0.25, 0]}>
        <mesh><boxGeometry args={[0.4, 0.35, 0.4]} />{mat(C.body)}</mesh>
        {[-0.12, 0.12].map((z) => <mesh key={z} position={[0.2, 0.05, z]}><sphereGeometry args={[0.04, 10, 8]} />{mat('#fff')}</mesh>)}
        {[-0.14, 0.14].map((z) => <mesh key={z} position={[-0.05, 0.25, z]}><boxGeometry args={[0.06, 0.2, 0.06]} />{mat(C.dark)}</mesh>)}
      </group>
      <group ref={tail} position={[-0.4, 0.1, 0]}><mesh position={[-0.2, 0.1, 0]}><boxGeometry args={[0.4, 0.05, 0.05]} />{mat(C.dark)}</mesh></group>
      {[[-0.28, -0.2], [-0.28, 0.2], [0.28, -0.2], [0.28, 0.2]].map(([x, z], i) => <mesh key={i} position={[x, -0.35, z]}><boxGeometry args={[0.1, 0.2, 0.1]} />{mat(C.dark)}</mesh>)}
    </group>
  );
}

function Scene({ id }: { id: DemoId }) {
  switch (id) {
    case 'quad': return <Multirotor arms={4} />;
    case 'cinewhoop': return <Multirotor arms={4} duct />;
    case 'tri': return <Multirotor arms={3} />;
    case 'hex': return <Multirotor arms={6} />;
    case 'plane': return <Plane />;
    case 'biped': return <Walker legs={2} />;
    case 'quadruped': return <Walker legs={4} />;
    case 'arm': return <Arm />;
    case 'hand': return <Hand />;
    case 'rover': return <Rover />;
    case 'pet': return <Pet />;
  }
}

// camera per demo, framed on the model and the space its motion covers; ground = radius of the soft floor disc (0: none)
const VIEW: Record<DemoId, { pos: [number, number, number]; at: [number, number, number]; ground: number }> = {
  quad: { pos: [1.3, 1.5, 1.6], at: [0, 0.32, 0], ground: 0.75 },
  cinewhoop: { pos: [1.3, 1.5, 1.6], at: [0, 0.32, 0], ground: 0.75 },
  tri: { pos: [1.3, 1.5, 1.6], at: [0, 0.32, 0], ground: 0.75 },
  hex: { pos: [1.5, 1.7, 1.85], at: [0, 0.32, 0], ground: 0.85 },
  plane: { pos: [0, 2.0, 3.4], at: [0, 0.9, 0], ground: 0 },
  biped: { pos: [1.3, 1.3, 3.0], at: [0, 0.92, 0], ground: 0.6 },
  quadruped: { pos: [1.7, 1.5, 3.1], at: [0.1, 0.72, 0], ground: 0.9 },
  arm: { pos: [1.1, 1.7, 2.8], at: [0.4, 0.7, 0], ground: 1.3 },
  hand: { pos: [1.7, 1.35, 1.6], at: [0, 0.95, 0.1], ground: 0 },
  rover: { pos: [0, 1.8, 2.3], at: [0, 0.1, 0], ground: 1.2 },
  pet: { pos: [1.4, 1.0, 2.2], at: [0.05, 0.45, 0], ground: 0.8 },
};

// run=false: demand loop, so the scene draws once (the still pose) and the GPU idles. Transparent: the tile behind sets light/dark.
export default function HobbyScene({ id, run }: { id: DemoId; run: boolean }) {
  const v = VIEW[id];
  return (
    <SafeCanvas frameloop={run ? 'always' : 'demand'} dpr={[1, 1.5]} camera={{ position: v.pos, fov: 40 }} onCreated={({ camera }) => camera.lookAt(...v.at)}>
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 5, 2]} intensity={1.6} />
      {v.ground > 0 && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}><circleGeometry args={[v.ground, 48]} /><meshBasicMaterial color="#808080" transparent opacity={0.18} /></mesh>}
      <Scene id={id} />
    </SafeCanvas>
  );
}
