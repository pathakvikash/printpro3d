'use client';
// Drone demos: 5 inch style quad, cinewhoop, tricopter, hexacopter, fixed wing and a hopping drone. Animation only; 1 unit is about 200 mm.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, ExtrudeGeometry, Group, LatheGeometry, MeshStandardMaterial, Shape, Vector2, BufferGeometry, Float32BufferAttribute, type Mesh } from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Ball, Bx, Cable, Cy, Flyer, M, MotorRotor, Studs, blurRotor, FOLLOW, clamp, easeOut, lerp, smooth, useDisposable, useRotorKit, type RotorKit } from './HobbyKit';

type V3 = [number, number, number];
type Reg = (i: number) => (g: Group | null) => void;
const DEG = Math.PI / 180;

/** Plates, standoffs, flight-controller stack, strapped battery and an angled camera: the part every multirotor shares. */
function Core({ round = 0, bat = [0.38, 0.14, 0.17], cam = true, gps = false }: { round?: number; bat?: V3; cam?: boolean; gps?: boolean }) {
  const by = 0.141 + bat[1] / 2;
  return (
    <group>
      {round ? <Cy r={round} h={0.03} p={[0, 0.015, 0]} m={M.carbon} seg={40} /> : <Bx s={[0.5, 0.03, 0.28]} p={[0, 0.015, 0]} m={M.carbon} rad={0.03} />}
      {round ? <Cy r={round * 0.8} h={0.012} p={[0, 0.135, 0]} m={M.carbon} seg={40} /> : <Bx s={[0.42, 0.012, 0.22]} p={[0, 0.135, 0]} m={M.carbon} rad={0.03} />}
      <Studs pts={[[0.15, 0.08, 0.08], [-0.15, 0.08, 0.08], [0.15, 0.08, -0.08], [-0.15, 0.08, -0.08]]} r={0.011} h={0.105} seg={10} m={M.petgOrange} />
      <Studs pts={[[0.15, 0.144, 0.08], [-0.15, 0.144, 0.08], [0.15, 0.144, -0.08], [-0.15, 0.144, -0.08], [0.15, 0.036, 0.08], [-0.15, 0.036, -0.08]]} r={0.011} h={0.008} seg={6} />
      <Bx s={[0.22, 0.012, 0.22]} p={[0, 0.056, 0]} m={M.pcb} rad={0.012} />
      <Bx s={[0.22, 0.012, 0.22]} p={[0, 0.09, 0]} m={M.pcb} rad={0.012} />
      <Bx s={[0.05, 0.014, 0.04]} p={[0.04, 0.103, 0.03]} m={M.black} />
      <Cy r={0.014} h={0.03} p={[-0.07, 0.108, -0.05]} m={M.alu} />
      <Cy r={0.014} h={0.03} p={[-0.07, 0.108, 0.05]} m={M.alu} />
      <Bx s={bat} p={[-0.02, by, 0]} m={M.lipo} rad={0.012} />
      <Bx s={[bat[0] * 0.55, 0.003, bat[2] * 0.7]} p={[-0.02, 0.141 + bat[1] + 0.0008, 0]} m={M.horn} />
      {[-1, 1].map((k) => <Bx key={k} s={[0.03, bat[1] + 0.012, bat[2] + 0.012]} p={[-0.02 + k * bat[0] * 0.3, by, 0]} m={M.strap} rad={0.004} />)}
      <Bx s={[0.034, 0.02, 0.05]} p={[-0.02 - bat[0] / 2 - 0.02, by, 0]} m={M.gold} rad={0.004} />
      <Cable pts={[[-0.02 - bat[0] / 2 - 0.03, by, 0], [-0.3, by - 0.05, 0.05], [-0.14, 0.1, 0.06]]} r={0.01} />
      {cam && (
        <group position={[0.27, 0.085, 0]} rotation={[0, 0, 0.5]}>
          {[-1, 1].map((k) => <Bx key={k} s={[0.1, 0.1, 0.012]} p={[0, 0, k * 0.07]} m={M.carbon} rad={0.006} />)}
          <Bx s={[0.09, 0.09, 0.13]} p={[0, 0, 0]} m={M.black} rad={0.012} />
          <Cy r={0.04} h={0.05} p={[0.065, 0, 0]} rot={[0, 0, Math.PI / 2]} m={M.alu} seg={24} />
          <Cy r={0.03} h={0.01} p={[0.092, 0, 0]} rot={[0, 0, Math.PI / 2]} m={M.glass} seg={24} />
          <Studs pts={[[0, 0, 0.076], [0, 0, -0.076]]} r={0.008} h={0.006} rot={[Math.PI / 2, 0, 0]} />
        </group>
      )}
      <Cy r={0.004} h={0.16} p={[-0.2, 0.2, -0.06]} rot={[0, 0, 0.5]} m={M.black} seg={6} />
      <Ball r={0.008} p={[-0.24, 0.27, -0.06]} m={M.black} />
      {gps && <><Cy r={0.008} h={0.05} p={[-0.12, 0.141 + bat[1] + 0.025, 0]} m={M.black} /><Cy r={0.07} h={0.03} p={[-0.12, 0.141 + bat[1] + 0.065, 0]} m={M.plaWhite} seg={28} /></>}
    </group>
  );
}

/** carbon arm along +X of length len, with a motor pad at the end and an LED */
function Arm({ len, w = 0.085, led }: { len: number; w?: number; led: 'front' | 'rear' }) {
  return (
    <group>
      <Bx s={[len + 0.02, 0.03, w]} p={[len / 2 + 0.03, 0.015, 0]} m={M.carbon} rad={0.012} />
      <Cy r={w * 0.72} h={0.03} p={[len, 0.015, 0]} m={M.carbon} seg={24} />
      <Bx s={[0.12, 0.004, 0.024]} p={[len * 0.55, 0.032, 0]} m={M.carbonEdge} />
      <Ball r={0.012} p={[len * 0.8, 0.036, 0]} m={led === 'front' ? M.ledWhite : M.ledRed} />
    </group>
  );
}
const colors = ['#e8561e', '#1e8fe8', '#e8561e', '#1e8fe8'];

function Quad() {
  const R = 0.55, ang = [45, 135, 225, 315].map((d) => d * DEG);
  return (
    <Flyer R={0.32} blades={3} rest={0} h={0.55} span={0.38} dirs={[1, -1, 1, -1]}>
      {(reg: Reg, kit: RotorKit) => (
        <>
          <Core />
          {ang.map((a, i) => (
            <group key={i} rotation={[0, -a, 0]}>
              <Arm len={R} led={Math.cos(a) > 0 ? 'front' : 'rear'} />
              <group position={[R, 0.03, 0]}><MotorRotor kit={kit} reg={reg} i={i} color={colors[i]} /></group>
            </group>
          ))}
        </>
      )}
    </Flyer>
  );
}

function Whoop() {
  const R = 0.36, ang = [45, 135, 225, 315].map((d) => d * DEG);
  const ductIn = useDisposable(() => new LatheGeometry([new Vector2(0.188, 0), new Vector2(0.19, 0.17)], 36), []);
  const wall = useDisposable(() => new MeshStandardMaterial({ color: '#d9d7d0', roughness: 0.6, side: DoubleSide }), []);
  return (
    <Flyer R={0.155} blades={3} rest={0} h={0.5} span={0.45} dirs={[1, -1, 1, -1]} tint="#8aa0c8">
      {(reg: Reg, kit: RotorKit) => (
        <>
          <Bx s={[0.4, 0.03, 0.22]} p={[0, 0.07, 0]} m={M.carbon} rad={0.03} />
          <Bx s={[0.15, 0.012, 0.15]} p={[0, 0.1, 0]} m={M.pcb} rad={0.01} />
          <Bx s={[0.22, 0.15, 0.14]} p={[0.07, 0.185, 0]} m={M.black} rad={0.02} />
          <Cy r={0.05} h={0.05} p={[0.19, 0.19, 0]} rot={[0, 0, Math.PI / 2]} m={M.alu} seg={24} />
          <Cy r={0.036} h={0.01} p={[0.218, 0.19, 0]} rot={[0, 0, Math.PI / 2]} m={M.glass} seg={24} />
          <Bx s={[0.2, 0.09, 0.12]} p={[-0.15, 0.17, 0]} m={M.lipo} rad={0.01} />
          <Bx s={[0.025, 0.1, 0.13]} p={[-0.12, 0.17, 0]} m={M.strap} rad={0.004} />
          <Ball r={0.012} p={[0.19, 0.092, 0.09]} m={M.ledGreen} />
          <Ball r={0.012} p={[-0.2, 0.092, 0.06]} m={M.ledRed} />
          {ang.map((a, i) => (
            <group key={i} rotation={[0, -a, 0]}>
              <Bx s={[R * 0.8, 0.026, 0.05]} p={[R * 0.4 + 0.04, 0.07, 0]} m={M.carbon} rad={0.008} />
              <group position={[R, 0, 0]}>
                <mesh geometry={ductIn} material={wall} />
                <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.plaWhite}><torusGeometry args={[0.2, 0.012, 8, 40]} /></mesh>
                <mesh position={[0, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.plaWhite}><torusGeometry args={[0.2, 0.012, 8, 40]} /></mesh>
                <Bx s={[0.025, 0.17, 0.4]} p={[0, 0.085, 0]} m={M.plaWhite} rad={0.006} />
                <group position={[0, 0.07, 0]}><group position={[0, 0.0, 0]}><MotorRotor kit={kit} reg={reg} i={i} color={colors[i]} k={0.7} /></group></group>
              </group>
            </group>
          ))}
        </>
      )}
    </Flyer>
  );
}

function Tri() {
  const R = 0.5, tail = useRef<Group>(null);
  return (
    <Flyer R={0.27} blades={2} rest={0} h={0.55} span={0.38} dirs={[1, -1, 1]} onFrame={(f) => { if (tail.current) tail.current.rotation.x = clamp(f.lat * 0.12, -0.45, 0.45); }}>
      {(reg: Reg, kit: RotorKit) => (
        <>
          <Core bat={[0.34, 0.13, 0.17]} />
          {[60, -60].map((d, i) => (
            <group key={d} rotation={[0, -d * DEG, 0]}>
              <Arm len={R} led="front" />
              <group position={[R, 0.03, 0]}><MotorRotor kit={kit} reg={reg} i={i} color={colors[i]} /></group>
            </group>
          ))}
          <group rotation={[0, -Math.PI, 0]}>
            <Arm len={R} led="rear" />
            <Bx s={[0.08, 0.05, 0.16]} p={[R - 0.02, 0.02, 0]} m={M.carbon} rad={0.01} />
            <Bx s={[0.09, 0.07, 0.04]} p={[R - 0.13, 0.065, 0.075]} m={M.servo} rad={0.006} />
            <Cy r={0.022} h={0.006} p={[R - 0.13, 0.065, 0.098]} rot={[Math.PI / 2, 0, 0]} m={M.horn} />
            <Cy r={0.004} h={0.12} p={[R - 0.07, 0.06, 0.09]} rot={[0, 0, Math.PI / 2]} m={M.steel} seg={6} />
            <group position={[R, 0.03, 0]}>
              <group ref={tail}>
                <Bx s={[0.07, 0.08, 0.1]} p={[0, 0.04, 0]} m={M.petgOrange} rad={0.012} />
                <group position={[0, 0.05, 0]}><MotorRotor kit={kit} reg={reg} i={2} color="#e8561e" /></group>
              </group>
            </group>
          </group>
        </>
      )}
    </Flyer>
  );
}

function Hex() {
  const R = 0.62, ang = [0, 60, 120, 180, 240, 300].map((d) => d * DEG);
  return (
    <Flyer R={0.27} blades={2} rest={0.14} h={0.5} span={0.42} dirs={[1, -1, 1, -1, 1, -1]}>
      {(reg: Reg, kit: RotorKit) => (
        <>
          <Core round={0.21} bat={[0.4, 0.15, 0.18]} gps />
          {ang.map((a, i) => (
            <group key={i} rotation={[0, -a, 0]}>
              <Arm len={R} w={0.07} led={Math.abs(a) < 1.5 || a > 5 ? 'front' : 'rear'} />
              <group position={[R, 0.03, 0]}><MotorRotor kit={kit} reg={reg} i={i} color={i % 2 ? '#1e8fe8' : '#e8561e'} k={1.1} /></group>
            </group>
          ))}
          {[-1, 1].map((k) => (
            <group key={k}>
              <Cy r={0.012} h={0.2} p={[0.1, -0.06, k * 0.2]} rot={[0.0, 0, 0]} m={M.carbon} />
              <Cy r={0.012} h={0.2} p={[-0.1, -0.06, k * 0.2]} m={M.carbon} />
              <Cy r={0.013} h={0.4} p={[0, -0.16, k * 0.2]} rot={[0, 0, Math.PI / 2]} m={M.carbon} />
            </group>
          ))}
        </>
      )}
    </Flyer>
  );
}

// ---------- fixed wing ----------
/** airfoil section (camber 2 %, thickness 12 %), LE at +x, extruded across the span and tapered with a little dihedral; centred on z */
function wingGeometry(chord: number, half: number, taper: number, dih: number, full = true) {
  const pts: Vector2[] = [], N = 14, m = 0.02, p = 0.4, t = 0.12;
  const yc = (x: number) => (x < p ? (m / (p * p)) * (2 * p * x - x * x) : (m / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * x - x * x));
  const yt = (x: number) => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4);
  const xs = Array.from({ length: N + 1 }, (_, i) => (1 - Math.cos((Math.PI * i) / N)) / 2);
  xs.forEach((x) => pts.push(new Vector2((0.5 - x) * chord, (yc(x) + yt(x)) * chord)));
  for (let i = N - 1; i > 0; i--) pts.push(new Vector2((0.5 - xs[i]) * chord, (yc(xs[i]) - yt(xs[i])) * chord));
  const depth = full ? half * 2 : half;
  const g = new ExtrudeGeometry(new Shape(pts), { depth, bevelEnabled: false, steps: 10 });
  g.translate(0, 0, full ? -half : 0);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i), s = 1 - (1 - taper) * (Math.abs(z) / half);
    pos.setXYZ(i, pos.getX(i) * s, pos.getY(i) * s + dih * Math.abs(z), z);
  }
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const out = mergeVertices(g, 1e-4); out.computeVertexNormals(); g.dispose();
  return out;
}

function Plane() {
  const root = useRef<Group>(null), prop = useRef<Group>(null);
  const kit = useRotorKit(0.17, 2, '#1d1f24');
  const wing = useDisposable(() => wingGeometry(0.27, 0.75, 0.6, 0.09), []);
  const tailP = useDisposable(() => wingGeometry(0.15, 0.26, 0.6, 0.0), []);
  const body = useDisposable(() => new LatheGeometry([[0.01, -0.62], [0.02, -0.46], [0.04, -0.27], [0.065, -0.07], [0.078, 0.1], [0.072, 0.26], [0.052, 0.38], [0.025, 0.44], [0.0, 0.455]].map(([x, y]) => new Vector2(x, y)), 28), []);
  const fin = useDisposable(() => {
    const g = new ExtrudeGeometry(new Shape([new Vector2(0.05, 0), new Vector2(-0.13, 0), new Vector2(-0.17, 0.2), new Vector2(-0.1, 0.2)]), { depth: 0.014, bevelEnabled: false });
    g.translate(0, 0, -0.007); return g;
  }, []);
  useFrame((s, dt) => {
    const a = s.clock.elapsedTime * 0.55 + 1.3, g = root.current;
    if (g) { g.rotation.order = 'YZX'; g.position.set(Math.cos(a) * 0.62, 1.05 + Math.sin(a * 2) * 0.08, Math.sin(a) * 0.62); g.rotation.set(0.38 + Math.sin(a * 3) * 0.03, Math.atan2(-Math.cos(a), -Math.sin(a)), Math.cos(a * 2) * 0.04); }
    if (prop.current) prop.current.rotation.y += dt * 150;
    blurRotor(kit, 0.9, dt);
  });
  return (
    <group ref={root} scale={1.25} name={FOLLOW}>
      <mesh geometry={body} material={M.plaIndigo} rotation={[0, 0, -Math.PI / 2]} />
      <mesh geometry={wing} material={M.plaWhite} position={[0.08, 0.02, 0]} />
      <mesh geometry={tailP} material={M.plaWhite} position={[-0.56, 0.02, 0]} />
      <mesh geometry={fin} material={M.plaIndigo} position={[-0.5, 0.03, 0]} />
      <Bx s={[0.05, 0.008, 0.2]} p={[-0.66, 0.03, 0]} m={M.petgOrange} rad={0.003} />
      {[-1, 1].map((k) => <Bx key={k} s={[0.06, 0.006, 0.34]} p={[-0.07, 0.07 + 0.0, k * 0.55]} m={M.petgOrange} rad={0.003} r={[0, 0, 0]} />)}
      <Ball r={0.013} p={[0.0, 0.11, 0.745]} m={M.ledGreen} />
      <Ball r={0.013} p={[0.0, 0.11, -0.745]} m={M.ledRed} />
      <Ball r={0.06} p={[0.14, 0.06, 0]} sc={[1.7, 0.75, 0.85]} m={M.glass} />
      <group position={[0.46, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <Cy r={0.04} h={0.1} p={[0, 0.06, 0]} top={0.0} m={M.petgOrange} seg={24} />
        <group ref={prop} position={[0, 0.01, 0]}>
          <mesh geometry={kit.geo} material={kit.blade} position={[0, 0.02, 0]} scale={1} />
        </group>
        <mesh geometry={kit.disc} material={kit.discMat} position={[0, 0.03, 0]} renderOrder={1} />
      </group>
    </group>
  );
}

// ---------- hopping drone: two wings with a rotor each, a printed body and a coil spring leg ----------
const T_HOP = 3.7, H_HOP = 0.8, L0 = 0.62, LC = 0.34;
/** one hop: absorb on landing, hold loaded, spin up, launch, rise, hover and stabilise, controlled descent; pure function of time */
export function hopAt(t: number) {
  const c = ((t % T_HOP) + T_HOP) % T_HOP;
  let foot = 0, L = L0, rate = 0.35, dih = 0.12, osc = 0, roll = 0, pitch = 0;
  if (c < 0.3) { const k = c / 0.3; L = lerp(L0, LC, easeOut(k)); rate = lerp(0.35, 0.15, k); dih = lerp(0.12, 0.7, smooth(k)); }
  else if (c < 0.85) { const k = (c - 0.3) / 0.55; L = LC + Math.sin(k * 9) * 0.004; rate = 0.15; dih = lerp(0.7, 0.95, smooth(k)); }
  else if (c < 1.15) { const k = (c - 0.85) / 0.3; L = LC - 0.025 * smooth(k); rate = lerp(0.15, 1, smooth(k)); dih = lerp(0.95, 0.8, smooth(k)); pitch = -0.04 * smooth(k); }
  else if (c < 1.32) { const k = (c - 1.15) / 0.17; L = lerp(LC - 0.025, L0, easeOut(k)); rate = 1; dih = lerp(0.8, 0.35, smooth(k)); pitch = -0.04; }
  else if (c < 1.95) {
    const s = c - 1.32, k = s / 0.63; foot = H_HOP * easeOut(k); L = L0 + 0.05 * Math.exp(-7 * s) * Math.cos(36 * s); rate = 1;
    dih = lerp(0.35, 0.12, smooth(k * 1.2)); pitch = lerp(-0.04, 0.05, smooth(k)); osc = 0.05 * Math.sin(s * 14);
  } else if (c < 2.75) {
    const s = c - 1.95; foot = H_HOP + 0.025 * Math.sin(s * 5); rate = 1; osc = 0.16 * Math.exp(-2.6 * s) * Math.sin(s * 15) + 0.03 * Math.sin(s * 3);
    roll = 0.07 * Math.exp(-2.2 * s) * Math.sin(s * 11); pitch = 0.05 * Math.cos(s * 4);
  } else {
    const k = (c - 2.75) / 0.95; foot = H_HOP * (1 - (0.35 * k + 0.65 * smooth(k))); rate = lerp(1, 0.35, smooth(k)); osc = 0.04 * Math.sin(c * 12) * (1 - k); pitch = 0.05 * (1 - k);
  }
  return { foot, L, rate, dih, osc, roll, pitch };
}

/** coil spring whose length can change every frame: ring positions and normals are rewritten in place (no per-frame allocation) */
function useCoil(rc: number, rw: number, turns: number) {
  const S = 16, seg = 6, n = turns * S + 1, rings = seg + 1;
  return useDisposable(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(new Float32Array(n * rings * 3), 3));
    g.setAttribute('normal', new Float32BufferAttribute(new Float32Array(n * rings * 3), 3));
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
      const a = i * rings + j, b = (i + 1) * rings + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    g.setIndex(idx);
    (g.userData as { set?: (h: number) => void }).set = (h: number) => {
      const P = g.getAttribute('position'), N = g.getAttribute('normal'), w = (2 * Math.PI * turns) / (n - 1), u = h / (n - 1);
      for (let i = 0; i < n; i++) {
        const f = i * w, sf = Math.sin(f), cf = Math.cos(f), cx = rc * cf, cy = u * i, cz = rc * sf;
        const tx = -rc * w * sf, ty = u, tz = rc * w * cf, tl = Math.hypot(tx, ty, tz);
        const nx = -cf, nz = -sf; // inward radial; binormal = T x N
        let bx = ty * nz, by = tz * nx - tx * nz, bz = -ty * nx; const bl = Math.hypot(bx, by, bz); bx /= bl; by /= bl; bz /= bl;
        void tl;
        for (let j = 0; j < rings; j++) {
          const th = (2 * Math.PI * j) / seg, c = Math.cos(th), s = Math.sin(th);
          const ox = c * nx + s * bx, oy = s * by, oz = c * nz + s * bz, k = i * rings + j;
          P.setXYZ(k, cx + rw * ox, cy + rw * oy, cz + rw * oz); N.setXYZ(k, ox, oy, oz);
        }
      }
      P.needsUpdate = true; N.needsUpdate = true; g.computeBoundingSphere();
    };
    return g;
  }, [rc, rw, turns]);
}

function Jumper() {
  const kit = useRotorKit(0.2, 2, '#23262c');
  const wing = useDisposable(() => wingGeometry(0.3, 0.5, 0.65, 0.0, false), []);
  const coil = useCoil(0.068, 0.011, 7);
  const top = useRef<Group>(null), foot = useRef<Group>(null), springMesh = useRef<Mesh>(null), body = useRef<Group>(null);
  const wings = useRef<(Group | null)[]>([]), spin = useRef<(Group | null)[]>([]);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime + 1.5, h = hopAt(t);
    foot.current?.position.set(0, h.foot, 0);
    if (springMesh.current) { springMesh.current.scale.set(1, 1, 1); (coil.userData as { set: (x: number) => void }).set(h.L - 0.07); }
    top.current?.position.set(0, 0.03 + h.L, 0);
    if (body.current) body.current.rotation.set(h.roll, 0, h.pitch);
    ([-1, 1] as const).forEach((side, i) => {
      const w = wings.current[i]; if (w) w.rotation.x = -side * h.dih + h.osc; // dihedral lifts the tip (rotation about X lowers the +z tip); osc rolls the pair differentially
      const sp = spin.current[i]; if (sp) sp.rotation.y += dt * h.rate * 170 * (i ? 1 : -1);
    });
    blurRotor(kit, h.rate, dt);
  });
  return (
    <group>
      <group ref={foot} name={FOLLOW}>
        <Cy r={0.05} h={0.03} p={[0, 0.015, 0]} m={M.rubber} seg={24} />
        <Cy r={0.012} h={0.02} p={[0, 0.04, 0]} m={M.steel} seg={10} />
        <mesh ref={springMesh} geometry={coil} material={M.steel} position={[0, 0.045, 0]} />
        <group ref={top}>
          <Cy r={0.088} h={0.07} p={[0, -0.035, 0]} m={M.petgOrange} seg={28} />
          <Bx s={[0.24, 0.014, 0.24]} p={[0, 0.007, 0]} m={M.petgOrange} rad={0.012} />
          <Studs pts={[[0.1, 0.017, 0.1], [-0.1, 0.017, 0.1], [0.1, 0.017, -0.1], [-0.1, 0.017, -0.1]]} r={0.01} h={0.008} seg={6} />
          <group ref={body}>
            <Bx s={[0.5, 0.14, 0.22]} p={[0, 0.085, 0]} m={M.plaWhite} rad={0.05} />
            <Bx s={[0.3, 0.05, 0.16]} p={[-0.02, 0.17, 0]} m={M.plaIndigo} rad={0.02} />
            <Bx s={[0.2, 0.03, 0.2]} p={[0.06, 0.085, 0]} m={M.carbon} rad={0.01} />
            <Ball r={0.018} p={[0.24, 0.09, 0]} m={M.ledGreen} />
            <Ball r={0.014} p={[-0.25, 0.1, 0]} m={M.ledRed} />
            {([-1, 1] as const).map((side, i) => (
              <group key={side} position={[0, 0.11, side * 0.1]}>
                <Bx s={[0.12, 0.08, 0.1]} p={[0, 0, side * 0.04]} m={M.petgOrange} rad={0.012} />
                <group ref={(g) => { wings.current[i] = g; }}>
                  <group position={[0, 0, side * 0.09]} scale={[1, 1, side]}>
                    <mesh geometry={wing} material={M.plaWhite} />
                    <Bx s={[0.1, 0.014, 0.08]} p={[0, 0.02, 0.02]} m={M.petgOrange} rad={0.006} />
                    <Cy r={0.016} h={0.07} p={[0, 0.05, 0.28]} m={M.petgOrange} seg={14} />
                    <group position={[0, 0.085, 0.28]}><MotorRotor kit={kit} reg={() => (g) => { spin.current[i] = g; }} i={i} color="#1e8fe8" k={0.8} /></group>
                    <Ball r={0.012} p={[0, 0.01, 0.5]} m={side > 0 ? M.ledGreen : M.ledRed} />
                  </group>
                </group>
              </group>
            ))}
          </group>
        </group>
      </group>
    </group>
  );
}

export function DroneScene({ id }: { id: string }) {
  switch (id) {
    case 'quad': return <Quad />;
    case 'cinewhoop': return <Whoop />;
    case 'tri': return <Tri />;
    case 'hex': return <Hex />;
    case 'plane': return <Plane />;
    case 'jumper': return <Jumper />;
  }
  return null;
}
