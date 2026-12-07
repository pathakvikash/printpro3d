'use client';
// Desk toys: catapult, meshing gear spinners, marble run. Animation only (not a physics result); procedural parts, no assets.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, ExtrudeGeometry, Group, Mesh, Path, Shape, SphereGeometry, Vector3 } from 'three';
import { Ball, Bx, Cy, M, clamp, lerp, smooth, smoother, useDisposable, type View } from './HobbyKit';

const TAU = Math.PI * 2, DEG = Math.PI / 180;

// ---------- catapult ----------
const XA = -0.1, YA = 0.4, AR = 0.45, CYC = 5.6, GR = 3, BR = 0.045, PSI_R = 125; // axle, arm reach, cycle, gravity, ball radius, release angle
const SR = 3 + 0.5 * Math.sqrt((215 - PSI_R) / 155); // time of release
/** arm angle (deg) over the cycle: winch back, hold, throw (accelerating) into the stop, bounce and settle */
function psiAt(s: number) {
  if (s < 2.4) return lerp(60, 215, smoother(s / 2.4));
  if (s < 3) return 215 + 0.5 * Math.sin(s * 50);
  if (s < 3.5) { const u = (s - 3) / 0.5; return 215 - 155 * u * u; }
  const q = s - 3.5;
  return 60 + 16 * Math.exp(-3.2 * q) * Math.abs(Math.sin(11 * q));
}
/** cup tilt relative to the arm: level while cocked, fixed to the arm during and after the throw, back to level before the next cycle */
const cupRel = (s: number, psi: number) => -psi * (1 - smooth((s - 3.2) / 0.35) * (1 - smooth((s - 4.6) / 0.8)));
function ballInCup(s: number): [number, number] {
  const psi = psiAt(s) * DEG, al = psi + cupRel(s, psi);
  return [XA + AR * Math.cos(psi) + 0.025 * Math.sin(al), YA + AR * Math.sin(psi) - 0.025 * Math.cos(al)];
}
/** ballistic flight from the release point with up to three bounces, then a short roll */
function ballFlight(q: number): [number, number] {
  let [x, y] = ballInCup(SR), vx = 1.5 * Math.sin(PSI_R * DEG), vy = -1.5 * Math.cos(PSI_R * DEG);
  for (let b = 0; b < 3; b++) {
    const tf = (vy + Math.sqrt(vy * vy + 2 * GR * (y - BR))) / GR;
    if (q < tf) return [x + vx * q, y + vy * q - 0.5 * GR * q * q];
    x += vx * tf; y = BR; vy = (vy - GR * tf) * -0.42; vx *= 0.75; q -= tf;
  }
  return [x + vx * (1 - Math.exp(-4 * q)) / 4, BR];
}
const rubber = new Vector3(), pull = new Vector3(), ylab = new Vector3(0, 1, 0);
/** lay a unit-length cylinder between a and b; it thins as it stretches */
function stretch(m: Mesh | null, a: Vector3, b: Vector3) {
  if (!m) return;
  pull.subVectors(b, a);
  const len = pull.length(), th = 0.009 * Math.sqrt(0.25 / Math.max(0.12, len));
  m.position.copy(a).addScaledVector(pull, 0.5); m.scale.set(th, len, th); m.quaternion.setFromUnitVectors(ylab, pull.normalize());
}

export function Catapult() {
  const arm = useRef<Group>(null), cup = useRef<Group>(null), ball = useRef<Group>(null), band = useRef<(Mesh | null)[]>([]);
  const bowl = useDisposable(() => new SphereGeometry(0.07, 18, 8, 0, TAU, Math.PI / 2, Math.PI / 2), []);
  const cupM = useDisposable(() => { const m = M.petgOrange.clone(); m.side = DoubleSide; return m; }, []);
  useFrame((st) => {
    const s = (st.clock.elapsedTime + 3.8) % CYC, psi = psiAt(s) * DEG;
    if (arm.current) arm.current.rotation.z = psi;
    if (cup.current) cup.current.rotation.z = cupRel(s, psi);
    const b = ball.current;
    if (b) {
      let k = 1;
      if (s < 1.6) k = 0;
      if (s >= 1.6 && s < 2) { const u = (s - 1.6) / 0.4, c = ballInCup(s); k = smooth(u * 4); b.position.set(c[0], c[1] + 0.4 * (1 - u * u), 0); }
      else if (s < SR) { const c = ballInCup(s); b.position.set(c[0], c[1], 0); }
      else { const c = ballFlight(s - SR); b.position.set(c[0], c[1], 0); k = 1 - smooth((s - 4.95) / 0.4); }
      b.scale.setScalar(Math.max(k, 0.001)); b.visible = k > 0.01;
      b.rotation.z = -b.position.x / BR;
    }
    const tail = rubber.set(XA - 0.2 * Math.cos(psi), YA - 0.2 * Math.sin(psi), 0);
    [-1, 1].forEach((k, i) => stretch(band.current[i], new Vector3(tail.x, tail.y, k * 0.13), new Vector3(-0.4, 0.15, k * 0.13)));
  });
  return (
    <group position={[-0.35, 0, 0]}>
      <Bx s={[0.9, 0.05, 0.44]} p={[0, 0.025, 0]} m={M.plaIndigo} rad={0.012} />
      {[-1, 1].map((k) => (
        <group key={k}>
          <Bx s={[0.07, 0.42, 0.05]} p={[XA, 0.26, k * 0.17]} m={M.plaIndigo} rad={0.01} />
          <Bx s={[0.2, 0.045, 0.04]} p={[XA - 0.1, 0.13, k * 0.17]} r={[0, 0, 0.9]} m={M.plaIndigo} rad={0.008} />
          <Bx s={[0.2, 0.045, 0.04]} p={[XA + 0.1, 0.13, k * 0.17]} r={[0, 0, -0.9]} m={M.plaIndigo} rad={0.008} />
          <Bx s={[0.04, 0.6, 0.04]} p={[0.07, 0.35, k * 0.17]} m={M.plaIndigo} rad={0.008} />
          <Cy r={0.012} h={0.1} p={[-0.4, 0.1, k * 0.13]} m={M.steel} seg={8} />
          <Cy r={0.022} h={0.01} p={[XA, YA, k * 0.215]} rot={[Math.PI / 2, 0, 0]} m={M.alu} />
        </group>
      ))}
      <Cy r={0.014} h={0.42} p={[XA, YA, 0]} rot={[Math.PI / 2, 0, 0]} m={M.steel} seg={12} />
      <Cy r={0.012} h={0.34} p={[0.07, 0.65, 0]} rot={[Math.PI / 2, 0, 0]} m={M.rubber} seg={10} />
      <group ref={arm} position={[XA, YA, 0]}>
        <Bx s={[0.57, 0.035, 0.05]} p={[0.085, 0, 0]} m={M.plaWhite} rad={0.008} />
        <Cy r={0.04} h={0.07} rot={[Math.PI / 2, 0, 0]} m={M.alu} seg={20} />
        <Cy r={0.01} h={0.28} p={[-0.2, 0, 0]} rot={[Math.PI / 2, 0, 0]} m={M.steel} seg={10} />
        <Bx s={[0.04, 0.02, 0.03]} p={[0.39, -0.03, 0]} m={M.petgOrange} />
        <group ref={cup} position={[AR, 0, 0]}><mesh geometry={bowl} material={cupM} /></group>
      </group>
      <group ref={ball}>
        <Ball r={BR} m={M.red} />
        <Ball r={0.012} p={[BR * 0.95, 0, 0]} m={M.plaWhite} />
        <Ball r={0.012} p={[0, BR * 0.95, 0]} m={M.plaWhite} />
      </group>
      {[0, 1].map((i) => <mesh key={i} ref={(m) => { band.current[i] = m; }} material={M.red}><cylinderGeometry args={[1, 1, 1, 8]} /></mesh>)}
    </group>
  );
}

// ---------- gear spinners ----------
const NA = 16, NB = 12, RA = 0.26, RB = (RA * NB) / NA, GD = 0.05; // tooth counts, pitch radii (same module), gear thickness
/** involute-ish trapezoid teeth around a pitch circle, three weight windows and a bearing bore; lies flat (y up), shape angle = rotation about Y */
function gearGeometry(N: number, R: number, hole: number, at: number, bore: number) {
  const p = TAU / N, rr = R - 0.04, ro = R + 0.032, sh = new Shape();
  const prof: [number, number][] = [[-0.5, rr], [-0.3, rr], [-0.17, ro], [0.17, ro], [0.3, rr]];
  let first = true;
  for (let i = 0; i < N; i++) for (const [f, r] of prof) {
    const a = (i + f) * p, x = r * Math.cos(a), y = r * Math.sin(a);
    if (first) { sh.moveTo(x, y); first = false; } else sh.lineTo(x, y);
  }
  sh.closePath();
  for (let k = 0; k < 3; k++) { const h = new Path(), a = (k * TAU) / 3; h.absarc(at * Math.cos(a), at * Math.sin(a), hole, 0, TAU, true); sh.holes.push(h); }
  const b = new Path(); b.absarc(0, 0, bore, 0, TAU, true); sh.holes.push(b);
  const g = new ExtrudeGeometry(sh, { depth: GD, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 14 });
  g.rotateX(-Math.PI / 2);
  return g;
}
function Gear({ g, m, hole, at, bore, x, spin }: { g: ExtrudeGeometry; m: typeof M.plaIndigo; hole: number; at: number; bore: number; x: number; spin: (r: Group | null) => void }) {
  return (
    <>
      <group position={[x, 0.055, 0]} ref={spin}>
        <mesh geometry={g} material={m} />
        {[0, 1, 2].map((k) => <Cy key={k} r={hole - 0.006} h={GD + 0.008} p={[at * Math.cos((k * TAU) / 3), GD / 2, -at * Math.sin((k * TAU) / 3)]} m={M.gold} seg={20} />)}
        <Cy r={bore} h={GD + 0.01} p={[0, GD / 2, 0]} m={M.alu} seg={24} />
        <Cy r={bore * 0.6} h={GD + 0.014} p={[0, GD / 2, 0]} m={M.black} seg={20} />
      </group>
      <Cy r={0.013} h={0.13} p={[x, 0.105, 0]} m={M.steel} seg={10} />
      <Cy r={0.028} h={0.016} p={[x, 0.12, 0]} m={M.alu} seg={6} />
    </>
  );
}
export function Spinner() {
  const a = useRef<Group | null>(null), b = useRef<Group | null>(null);
  const ga = useDisposable(() => gearGeometry(NA, RA, 0.06, 0.135, 0.05), []);
  const gb = useDisposable(() => gearGeometry(NB, RB, 0.04, 0.095, 0.04), []);
  const xa = -0.195, xb = xa + RA + RB;
  useFrame((s) => {
    const th = 0.4 + s.clock.elapsedTime * 1; // A turns; B turns the other way by the tooth ratio, a half pitch out of phase so the teeth interlock
    if (a.current) a.current.rotation.y = th;
    if (b.current) b.current.rotation.y = Math.PI / NB - (th * NA) / NB;
  });
  return (
    <>
      <Bx s={[1.12, 0.04, 0.64]} p={[0, 0.02, 0]} m={M.carbonEdge} rad={0.02} />
      <Gear g={ga} m={M.plaIndigo} hole={0.06} at={0.135} bore={0.05} x={xa} spin={(r) => { a.current = r; }} />
      <Gear g={gb} m={M.petgOrange} hole={0.04} at={0.095} bore={0.04} x={xb} spin={(r) => { b.current = r; }} />
    </>
  );
}

// ---------- marble run ----------
const MR = 0.055, MT = 0.015, TH = 6 * DEG, RL = 1.1 / Math.cos(TH), MG = 3.2, MACC = 0.5; // marble radius, half slab, tilt, ramp length, gravity, rolling acceleration
const RAMPS = [1, -1, 1].map((d, k) => { const ym = 0.88 - 0.27 * k, xh = -d * 0.7; return { d, xh, yh: ym + (RL / 2) * Math.sin(TH), xc: xh + d * (RL / 2) * Math.cos(TH), yc: ym }; });
const FLOOR = 0.06 + MR, SLOT = 0.8;
/** simulates one marble lap at 240 Hz and stores x, y, roll angle and scale every other step: pour out of the funnel, three ramps, floor, slot */
function simulate() {
  const out: number[] = [];
  let x = -0.55, y = 1.24, vx = 0, vy = 0, ang = 0, w = 0, sc = 1, mode = 'free', tgt = 0, s = 0, va = 0, tm = 0, n = 0;
  const dt = 1 / 240, c = Math.cos(TH), sn = Math.sin(TH);
  for (let i = 0; i < 4800 && !(mode === 'wait' && tm > 0.5); i++) {
    tm += dt;
    if (mode === 'free') {
      vy -= MG * dt; x += vx * dt; y += vy * dt; ang += w * dt;
      if (tgt < 3) {
        const r = RAMPS[tgt];
        if ((x - r.xh) * r.d < 0.055 && vx * r.d < 0) { x = r.xh + r.d * 0.055; vx *= -0.3; }
        const dx = x - r.xc, dy = y - r.yc, along = dx * r.d * c - dy * sn, up = dx * r.d * sn + dy * c;
        if (Math.abs(along) <= RL / 2 && up <= MR + MT && up > -0.1) {
          va = vx * r.d * c - vy * sn; s = along + RL / 2; mode = 'ramp';
          if (s < 0.055) { s = 0.055; if (va < 0) va *= -0.3; }
        }
      } else if (y <= FLOOR) { y = FLOOR; vy *= -0.35; vx *= 0.4; if (Math.abs(vy) < 0.25) { vy = 0; mode = 'floor'; tm = 0; } }
    } else if (mode === 'ramp') {
      const r = RAMPS[tgt];
      va += MACC * dt; s += va * dt; ang -= (va * r.d * dt) / MR;
      if (s < 0.055) { s = 0.055; if (va < 0) va *= -0.3; }
      x = r.xh + r.d * s * c + r.d * sn * (MR + MT); y = r.yh - s * sn + c * (MR + MT);
      if (s >= RL) { vx = va * r.d * c; vy = -va * sn; w = (-va * r.d) / MR; mode = 'free'; tgt++; }
    } else if (mode === 'floor') {
      x += vx * dt; vx = Math.abs(vx) < 0.03 ? 0 : vx - Math.sign(vx) * 0.9 * dt; ang -= (vx * dt) / MR;
      if (tm > 0.9) { mode = 'sink'; tm = 0; }
    } else if (mode === 'sink') {
      sc = 1 - smooth(tm / 0.3); x += (SLOT - x) * 6 * dt; y -= 0.1 * dt;
      if (tm > 0.3) { mode = 'wait'; tm = 0; sc = 0; }
    }
    if (i % 2 === 0) { out.push(x, y, ang, sc); n++; }
  }
  return { d: new Float32Array(out), n };
}

export function Marble() {
  const m = useRef<Group>(null);
  const run = useDisposable(() => ({ ...simulate(), dispose() {} }), []);
  const ramp = [0, 1, 2].map((k) => k);
  const tube = useDisposable(() => { const mt = M.plaWhite.clone(); mt.side = DoubleSide; return mt; }, []);
  const colors = [M.petgOrange, M.plaWhite, M.petgBlue];
  useFrame((st) => {
    const g = m.current; if (!g) return;
    const k = (((st.clock.elapsedTime + 2.6) / (run.n / 120)) % 1) * run.n, i = Math.floor(k) % run.n, j = (i + 1) % run.n, f = k - Math.floor(k), d = run.d;
    const v = (o: number) => lerp(d[i * 4 + o], d[j * 4 + o], f);
    g.position.set(v(0), v(1), 0); g.rotation.z = d[i * 4 + 2] + (d[j * 4 + 2] - d[i * 4 + 2]) * (j > i ? f : 0); g.scale.setScalar(Math.max(0.001, clamp(d[i * 4 + 3] + (d[j * 4 + 3] - d[i * 4 + 3]) * f)));
  });
  return (
    <>
      <Bx s={[1.9, 0.06, 0.5]} p={[0, 0.03, 0]} m={M.carbonEdge} rad={0.02} />
      <Bx s={[1.76, 1.24, 0.03]} p={[0, 0.68, -0.16]} m={M.plaIndigo} rad={0.012} />
      <Bx s={[0.14, 0.01, 0.12]} p={[SLOT, 0.062, 0]} m={M.black} />
      <mesh position={[-0.55, 1.25, 0]} material={tube}><cylinderGeometry args={[0.11, 0.07, 0.14, 24, 1, true]} /></mesh>
      <Bx s={[0.03, 0.14, 0.06]} p={[-0.55, 1.25, -0.13]} m={M.plaWhite} />
      {ramp.map((k) => {
        const r = RAMPS[k], hx = -r.d * (RL / 2 + 0.01);
        return (
          <group key={k} position={[r.xc, r.yc, 0]} rotation={[0, 0, -r.d * TH]}>
            <Bx s={[RL, 0.03, 0.17]} m={colors[k]} rad={0.006} />
            {[-1, 1].map((z) => <Bx key={z} s={[RL, 0.05, 0.014]} p={[0, 0.04, z * 0.082]} m={colors[k]} rad={0.005} />)}
            <Bx s={[0.02, 0.08, 0.17]} p={[hx, 0.03, 0]} m={colors[k]} />
            {[-1, 1].map((e) => <Cy key={e} r={0.012} h={0.07} p={[e * (RL / 2 - 0.08), 0, -0.12]} rot={[Math.PI / 2, 0, 0]} m={M.steel} seg={10} />)}
          </group>
        );
      })}
      <group ref={m}>
        <mesh><sphereGeometry args={[MR, 24, 16]} /><meshStandardMaterial color="#bfe3ff" transparent opacity={0.5} roughness={0.04} metalness={0.05} /></mesh>
        <Ball r={0.026} m={M.petgOrange} />
        <Ball r={0.014} p={[0.026, 0.012, 0]} m={M.petgBlue} />
        <Ball r={0.012} p={[-0.02, -0.02, 0]} m={M.plaWhite} />
      </group>
    </>
  );
}

export const VIEWS: Record<string, View> = {
  catapult: { dir: [0.9, 0.7, 2.8], at: [0.02, 0.48, 0], half: [0.98, 0.54, 0.28], ground: 1.15 },
  spinner: { dir: [0.3, 1.9, 1.5], at: [0.03, 0.08, 0], half: [0.58, 0.1, 0.34], ground: 0.75, shadow: 0.5 },
  marble: { dir: [0.7, 0.7, 2.8], at: [0, 0.68, 0], half: [0.9, 0.64, 0.3], ground: 1.0 },
};
