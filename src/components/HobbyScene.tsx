'use client';
// Procedural animations for /drones and /robotics ("Play demo"). Primitives only, no assets. This is an ANIMATION, not a physics result.
// Loaded through next/dynamic from HobbyDemo only after a tap, so three never reaches the first load of those routes.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3, type Group, type Mesh } from 'three';
import SafeCanvas from './WebGLCanvas';

export type { DemoId } from '@/lib/dronesRobotics';
import type { DemoId } from '@/lib/dronesRobotics';

const C = { body: '#4f46e5', dark: '#1f2937', accent: '#f59e0b', light: '#e5e7eb', ground: '#d6d3cb' };
const mat = (color: string) => <meshStandardMaterial color={color} roughness={0.6} metalness={0.1} />;
const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

// ----- drones: takeoff, hover, a loop, landing, on a 12 s cycle -----
function flight(t: number) {
  const c = t % 12;
  const lift = c < 2 ? smooth(c / 2) : c > 10 ? 1 - smooth((c - 10) / 2) : 1;
  const run = c >= 4 && c <= 10 ? (c - 4) / 6 : c > 10 ? 1 : 0;
  const a = run * Math.PI * 2;
  return { y: 0.15 + lift * 1.1, x: Math.sin(a) * 1.3 * smooth(clamp01(run * 8)) * (c > 10 ? 0 : 1), z: (1 - Math.cos(a)) * 0.9 * (c > 10 ? 0 : 1), spin: 5 + 45 * lift, tilt: c > 4 && c < 10 ? 0.15 : 0 };
}

function Multirotor({ arms, duct }: { arms: number; duct?: boolean }) {
  const root = useRef<Group>(null);
  const props = useRef<(Group | null)[]>([]);
  const R = arms === 6 ? 0.75 : arms === 3 ? 0.6 : 0.62;
  const base = arms === 4 ? Math.PI / 4 : arms === 3 ? Math.PI / 2 : 0;
  useFrame((s, dt) => {
    const f = flight(s.clock.elapsedTime);
    if (root.current) { root.current.position.set(f.x, f.y, f.z); root.current.rotation.x = -f.tilt; }
    props.current.forEach((p, i) => { if (p) p.rotation.y += dt * f.spin * (i % 2 ? 1 : -1); });
  });
  return (
    <group ref={root}>
      <mesh><cylinderGeometry args={[0.22, 0.22, 0.1, 24]} />{mat(C.body)}</mesh>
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

function Plane() {
  const root = useRef<Group>(null);
  const prop = useRef<Group>(null);
  useFrame((s, dt) => {
    const a = s.clock.elapsedTime * 0.5;
    if (root.current) {
      root.current.position.set(Math.cos(a) * 2, 1.2 + Math.sin(a * 2) * 0.1, Math.sin(a) * 2);
      root.current.rotation.set(0.0, -a, 0);
      root.current.rotation.x = 0.25; // bank
    }
    if (prop.current) prop.current.rotation.x += dt * 40;
  });
  return (
    <group ref={root}>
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
      {pos.map(([x, z], i) => (
        <group key={i} ref={(g) => { L.current[i] = g; }} position={[x, 0, z]}>
          <mesh position={[0, -0.25, 0]}><boxGeometry args={[0.1, 0.5, 0.1]} />{mat(C.body)}</mesh>
          <group position={[0, -0.5, 0]}><mesh position={[0, -0.25, 0]}><boxGeometry args={[0.08, 0.5, 0.08]} />{mat(C.dark)}</mesh></group>
        </group>
      ))}
    </group>
  );
}

// pick-and-place: joint poses [base, shoulder, elbow, jaw] held in turn, smooth between them; the block rides with the hand while carried
const POSES: [number, number, number, number][] = [
  [0.9, 0.9, 1.0, 0.5], [0.9, 0.5, 1.3, 0.5], [0.9, 0.5, 1.3, 0.1], [0.9, 0.9, 1.0, 0.1],
  [-0.9, 0.9, 1.0, 0.1], [-0.9, 0.5, 1.3, 0.1], [-0.9, 0.5, 1.3, 0.5], [-0.9, 0.9, 1.0, 0.5],
];
function Arm() {
  const base = useRef<Group>(null), sh = useRef<Group>(null), el = useRef<Group>(null), hand = useRef<Group>(null), jaw1 = useRef<Mesh>(null), jaw2 = useRef<Mesh>(null), cube = useRef<Mesh>(null);
  const v = useRef(new Vector3());
  useFrame((s) => {
    const k = (s.clock.elapsedTime * 0.5) % POSES.length, i = Math.floor(k), f = smooth(clamp01((k - i) * 1.6));
    const a = POSES[i], b = POSES[(i + 1) % POSES.length];
    const p = a.map((x, j) => x + (b[j] - x) * f);
    if (base.current) base.current.rotation.y = p[0];
    if (sh.current) sh.current.rotation.z = -p[1] + 0.3;
    if (el.current) el.current.rotation.z = p[2];
    if (jaw1.current && jaw2.current) { jaw1.current.position.z = 0.03 + p[3] * 0.1; jaw2.current.position.z = -0.03 - p[3] * 0.1; }
    if (cube.current && hand.current) {
      const carry = k >= 2.6 && k < 6.4;
      if (carry) { hand.current.getWorldPosition(v.current); cube.current.position.copy(v.current); cube.current.position.y -= 0.12; }
      else cube.current.position.set(Math.cos(k < 4 ? 0.9 : -0.9) * 1.05, 0.08, -Math.sin(k < 4 ? 0.9 : -0.9) * 1.05);
    }
  });
  return (
    <>
      <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.35, 0.4, 0.2, 24]} />{mat(C.dark)}</mesh>
      <group ref={base} position={[0, 0.2, 0]}>
        <group ref={sh}>
          <mesh position={[0, 0.5, 0]}><boxGeometry args={[0.14, 1, 0.14]} />{mat(C.body)}</mesh>
          <group position={[0, 1, 0]}>
            <group ref={el}>
              <mesh position={[0.45, 0, 0]}><boxGeometry args={[0.9, 0.12, 0.12]} />{mat(C.accent)}</mesh>
              <group ref={hand} position={[0.9, -0.05, 0]}>
                <mesh position={[0, -0.05, 0]}><boxGeometry args={[0.1, 0.1, 0.2]} />{mat(C.dark)}</mesh>
                <mesh ref={jaw1} position={[0, -0.15, 0.1]}><boxGeometry args={[0.05, 0.15, 0.02]} />{mat(C.light)}</mesh>
                <mesh ref={jaw2} position={[0, -0.15, -0.1]}><boxGeometry args={[0.05, 0.15, 0.02]} />{mat(C.light)}</mesh>
              </group>
            </group>
          </group>
        </group>
      </group>
      <mesh ref={cube}><boxGeometry args={[0.16, 0.16, 0.16]} />{mat('#ef4444')}</mesh>
    </>
  );
}

// hand: each finger is 3 nested links; all curl together around a ball, open, repeat
function Finger({ x, z, len, curl, rot = 0 }: { x: number; z: number; len: number; curl: React.MutableRefObject<number>; rot?: number }) {
  const g = useRef<Group[]>([]);
  useFrame(() => g.current.forEach((n, i) => { if (n) n.rotation.z = -curl.current * (0.9 + i * 0.25); }));
  const seg = (i: number, l: number): React.ReactNode => (
    <group ref={(n) => { if (n) g.current[i] = n; }} position={i === 0 ? [0, 0, 0] : [0, l * 1.0, 0]} key={i}>
      <mesh position={[0, l / 2, 0]}><boxGeometry args={[0.09, l, 0.09]} />{mat(i === 2 ? C.accent : C.body)}</mesh>
      {i < 2 && seg(i + 1, l * 0.8)}
    </group>
  );
  return <group position={[x, 0.3, z]} rotation={[0, rot, 0]}>{seg(0, len * 0.45)}</group>;
}
function Hand() {
  const curl = useRef(0);
  useFrame((s) => { const k = (s.clock.elapsedTime % 5) / 5; curl.current = k < 0.4 ? smooth(k / 0.4) : k < 0.6 ? 1 : k < 0.9 ? 1 - smooth((k - 0.6) / 0.3) : 0; });
  return (
    <group rotation={[0, 0.5, 0]} position={[0, 0.6, 0]}>
      <mesh><boxGeometry args={[0.5, 0.6, 0.15]} />{mat(C.dark)}</mesh>
      {[-0.18, -0.06, 0.06, 0.18].map((x, i) => <Finger key={i} x={x} z={0} len={i === 0 || i === 3 ? 0.55 : 0.65} curl={curl} />)}
      <Finger x={-0.3} z={0} len={0.45} curl={curl} rot={0} />
      <mesh position={[0, 0.78, 0.22]}><sphereGeometry args={[0.2, 24, 16]} />{mat('#ef4444')}</mesh>
    </group>
  );
}

function Rover() {
  const root = useRef<Group>(null);
  const wheels = useRef<(Mesh | null)[]>([]);
  useFrame((s) => {
    const a = s.clock.elapsedTime * 0.6;
    if (root.current) { root.current.position.set(Math.cos(a) * 1.6, 0.2, Math.sin(a) * 1.6); root.current.rotation.y = -a - Math.PI / 2; }
    wheels.current.forEach((w) => { if (w) w.rotation.z = -s.clock.elapsedTime * 6; });
  });
  return (
    <group ref={root}>
      <mesh position={[0, 0.12, 0]}><boxGeometry args={[0.8, 0.12, 0.5]} />{mat(C.body)}</mesh>
      <mesh position={[0.2, 0.25, 0]}><boxGeometry args={[0.25, 0.14, 0.3]} />{mat(C.accent)}</mesh>
      {[[-0.3, -0.3], [-0.3, 0.3], [0.3, -0.3], [0.3, 0.3]].map(([x, z], i) => (
        <mesh key={i} ref={(m) => { wheels.current[i] = m; }} position={[x, 0.05, z]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.15, 0.15, 0.1, 20]} />{mat(C.dark)}</mesh>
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

// run=false: demand loop, so the scene draws once (the still pose) and the GPU idles
export default function HobbyScene({ id, run }: { id: DemoId; run: boolean }) {
  return (
    <SafeCanvas frameloop={run ? 'always' : 'demand'} dpr={[1, 1.5]} camera={{ position: [3.4, 2.4, 3.8], fov: 45 }} onCreated={({ camera }) => camera.lookAt(0, 0.8, 0)}>
      <color attach="background" args={['#ebe8e1']} />
      <ambientLight intensity={0.8} />
      <directionalLight position={[3, 5, 2]} intensity={1.6} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[3.2, 48]} />{mat(C.ground)}</mesh>
      <Scene id={id} />
    </SafeCanvas>
  );
}
