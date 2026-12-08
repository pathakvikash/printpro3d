'use client';
// Pet demos: hamster wheel and treat ball. Animation only (not a physics result); procedural parts, no assets.
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CylinderGeometry, DoubleSide, Group, InstancedMesh, MeshStandardMaterial, Object3D, SphereGeometry, TorusGeometry, Vector3, type Material } from 'three';
import { Ball, Bx, Cy, FOLLOW, M, smooth, useDisposable, type View } from './HobbyKit';

type V3 = [number, number, number];
const TAU = Math.PI * 2;
const std = (color: string, roughness: number, o: Partial<ConstructorParameters<typeof MeshStandardMaterial>[0]> = {}) => new MeshStandardMaterial({ color, roughness, metalness: 0, ...o });

/** Identical boxes around a circle (XY plane, axis Z), one draw call. size = [radial, tangential, along Z]. */
function Ring({ n, r, size, m, step = 1, from = 0 }: { n: number; r: number; size: V3; m: Material; step?: number; from?: number }) {
  const ref = useRef<InstancedMesh>(null);
  const idx = useMemo(() => Array.from({ length: Math.ceil((n - from) / step) }, (_, i) => from + i * step), [n, step, from]);
  useLayoutEffect(() => {
    const im = ref.current; if (!im) return;
    const o = new Object3D();
    idx.forEach((k, i) => { const a = (k * TAU) / n; o.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); o.rotation.set(0, 0, a); o.scale.set(...size); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.instanceMatrix.needsUpdate = true;
  }, [idx, n, r, size]);
  return <instancedMesh ref={ref} args={[undefined, m, idx.length]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /></instancedMesh>;
}

// ---------- hamster wheel ----------
const W = 0.34, R = 0.46, CY = 0.54, SPIN = 1.15, TROT = 2.4; // wheel width, radius, axle height, rad/s, steps/s
const COL_Z = -W / 2 - 0.085;
export function HamsterWheel() {
  const wheel = useRef<Group>(null), ham = useRef<Group>(null), legs = useRef<(Group | null)[]>([]);
  const fur = useDisposable(() => std('#d9a45f', 0.9), []);
  const cream = useDisposable(() => std('#f4e7cf', 0.9), []);
  const dark = useDisposable(() => std('#1a1412', 0.35), []);
  const pink = useDisposable(() => std('#e8a2a0', 0.7), []);
  const clear = useDisposable(() => std('#cfe2ff', 0.1, { transparent: true, opacity: 0.14, depthWrite: false, side: DoubleSide }), []);
  const drum = useDisposable(() => new CylinderGeometry(R, R, W, 72, 1, true).rotateX(Math.PI / 2), []);
  const rim = useDisposable(() => new TorusGeometry(R - 0.004, 0.014, 10, 72), []);
  useFrame((s) => {
    const t = s.clock.elapsedTime, ph = TAU * TROT * t;
    if (wheel.current) wheel.current.rotation.z = -SPIN * t;
    // hamster stands on the inner surface a little ahead of the bottom, nose tilted up the slope
    const phi = 0.2 + 0.025 * Math.sin(t * 0.8), h = 0.168 + 0.006 * Math.sin(2 * ph), rr = R - 0.013;
    if (ham.current) {
      ham.current.position.set(Math.sin(phi) * rr - Math.sin(phi) * h, CY - Math.cos(phi) * rr + Math.cos(phi) * h, 0);
      ham.current.rotation.z = phi;
    }
    legs.current.forEach((g, i) => {
      if (!g) return;
      const a = ph + (i === 0 || i === 3 ? 0 : Math.PI);
      g.rotation.z = 0.7 * Math.sin(a);
      g.scale.y = 1 - 0.3 * Math.max(0, Math.cos(a)); // foot lifts while it swings forward
    });
  });
  const hips: [number, number][] = [[0.085, 0.06], [0.085, -0.06], [-0.085, 0.06], [-0.085, -0.06]];
  return (
    <>
      {/* stand: base plate, upright, braces, 608 bearing seat */}
      <Bx s={[1.05, 0.04, 0.62]} p={[0, 0.02, -0.06]} m={M.carbonEdge} rad={0.015} />
      <Bx s={[0.2, CY + 0.06, 0.04]} p={[0, (0.04 + CY + 0.1) / 2, COL_Z]} m={M.plaWhite} rad={0.02} />
      {[-1, 1].map((k) => <Bx key={k} s={[0.04, 0.5, 0.04]} p={[k * 0.2, 0.28, COL_Z]} r={[0, 0, k * 0.42]} m={M.plaWhite} rad={0.01} />)}
      <Cy r={0.075} h={0.03} p={[0, CY, COL_Z + 0.015]} rot={[Math.PI / 2, 0, 0]} m={M.plaIndigo} seg={32} />
      <Cy r={0.046} h={0.031} p={[0, CY, COL_Z + 0.015]} rot={[Math.PI / 2, 0, 0]} m={M.steel} seg={32} />
      <Cy r={0.026} h={0.032} p={[0, CY, COL_Z + 0.015]} rot={[Math.PI / 2, 0, 0]} m={M.black} seg={20} />
      {/* the wheel: solid drum, opaque back wall with hub, clear front wall so the hamster shows */}
      <group ref={wheel} position={[0, CY, 0]}>
        <mesh geometry={drum} material={M.plaIndigo} />
        <Ring n={36} r={R - 0.012} size={[0.012, 0.022, W * 0.94]} m={M.plaWhite} />
        <Ring n={8} r={R + 0.004} size={[0.012, 0.1, W]} m={M.petgOrange} />
        <Cy r={R} h={0.015} p={[0, 0, -W / 2]} rot={[Math.PI / 2, 0, 0]} m={M.plaIndigo} seg={72} />
        <Cy r={0.1} h={0.05} p={[0, 0, -W / 2 + 0.03]} rot={[Math.PI / 2, 0, 0]} m={M.plaWhite} seg={32} />
        {[0, 1, 2].map((i) => <Bx key={i} s={[2 * R * 0.92, 0.024, 0.012]} p={[0, 0, -W / 2 + 0.012]} r={[0, 0, (i * Math.PI) / 3]} m={M.plaWhite} />)}
        <Cy r={R} h={0.008} p={[0, 0, W / 2]} rot={[Math.PI / 2, 0, 0]} m={clear} seg={72} />
        <mesh geometry={rim} material={M.petgBlue} position={[0, 0, W / 2]} />
        <mesh geometry={rim} material={M.petgBlue} position={[0, 0, -W / 2]} />
        {[0, 1, 2].map((i) => <Bx key={i} s={[2 * R * 0.97, 0.016, 0.01]} p={[0, 0, W / 2 + 0.004]} r={[0, 0, (i * Math.PI) / 3 + 0.4]} m={M.petgBlue} />)}
        <Cy r={0.055} h={0.03} p={[0, 0, W / 2 + 0.012]} rot={[Math.PI / 2, 0, 0]} m={M.plaWhite} seg={24} />
        <Cy r={0.016} h={W + 0.14} p={[0, 0, -0.04]} rot={[Math.PI / 2, 0, 0]} m={M.steel} seg={16} />
        <Cy r={0.028} h={0.02} p={[0, 0, W / 2 + 0.035]} rot={[Math.PI / 2, 0, 0]} m={M.steel} seg={6} />
      </group>
      {/* hamster: rounded body, trotting in place */}
      <group ref={ham}>
        <Ball r={0.1} sc={[1.35, 0.95, 0.95]} m={fur} />
        <Ball r={0.07} p={[0.02, -0.02, 0]} sc={[1.2, 0.8, 0.9]} m={cream} />
        <Ball r={0.075} p={[0.14, 0.03, 0]} sc={[1, 0.92, 0.95]} m={fur} />
        <Ball r={0.04} p={[0.2, 0, 0]} sc={[1, 0.8, 0.9]} m={cream} />
        <Ball r={0.011} p={[0.238, 0.012, 0]} m={pink} />
        {[-1, 1].map((k) => (
          <group key={k}>
            <Ball r={0.011} p={[0.172, 0.062, k * 0.05]} m={dark} />
            <Ball r={0.028} p={[0.108, 0.1, k * 0.05]} sc={[0.6, 1, 1]} m={pink} />
            <Ball r={0.042} p={[0.16, -0.005, k * 0.055]} sc={[1, 0.9, 0.7]} m={cream} />
          </group>
        ))}
        <Ball r={0.02} p={[-0.14, -0.01, 0]} m={cream} />
        {hips.map(([x, z], i) => (
          <group key={i} position={[x, -0.055, z]} ref={(g) => { legs.current[i] = g; }}>
            <Cy r={0.016} h={0.1} p={[0, -0.05, 0]} m={fur} seg={10} />
            <Ball r={0.021} p={[0.012, -0.108, 0]} sc={[1.5, 0.7, 1]} m={cream} />
          </group>
        ))}
      </group>
    </>
  );
}

// ---------- treat ball ----------
const BR = 0.2, A = 0.62, LOOP = 7, T_DROP = LOOP / 8, GRAV = 2.4, PR = 0.03;
// the ball rolls to a bumper, bounces off, rolls to the other one; x is a pure function of the loop time c
const xAt = (c: number) => { const f = TAU * (c / LOOP); return A * (0.6 * (2 / Math.PI) * Math.asin(Math.sin(f)) + 0.4 * Math.sin(f)); };
const DW = new Vector3(0.1, -0.3, 0.95).normalize(); // hole direction (world) at the moment a treat falls out: facing the camera, a little down
const XD = xAt(T_DROP), HOLE = new Vector3(DW.x * Math.cos(XD / BR) - DW.y * Math.sin(XD / BR), DW.x * Math.sin(XD / BR) + DW.y * Math.cos(XD / BR), DW.z); // hole in the ball's own frame
const VX = (xAt(T_DROP + 0.01) - xAt(T_DROP - 0.01)) / 0.02;
const V0 = new Vector3(VX + DW.x * 0.35, DW.y * 0.35 + 0.3, DW.z * 0.35);
const P0 = new Vector3(XD + DW.x * BR, BR + DW.y * BR, DW.z * BR);
/** treat after leaving the hole: one fall, one small bounce, then rolls to a stop on the floor; tau seconds after the drop */
function treatAt(tau: number, out: Vector3) {
  const t1 = (V0.y + Math.sqrt(V0.y * V0.y + 2 * GRAV * (P0.y - PR))) / GRAV; // first landing
  const vb = (GRAV * t1 - V0.y) * 0.35, t2 = (2 * vb) / GRAV;
  const slide = (v: number, u: number) => (v * (1 - Math.exp(-3 * u))) / 3;
  let y = PR;
  if (tau < t1) y = P0.y + V0.y * tau - 0.5 * GRAV * tau * tau;
  else if (tau < t1 + t2) { const u = tau - t1; y = PR + vb * u - 0.5 * GRAV * u * u; }
  return out.set(P0.x + slide(V0.x, tau), y, P0.z + slide(V0.z, tau));
}
const Z_AXIS = new Vector3(0, 0, 1);
const STILL = T_DROP + 0.24; // clock 0 shows the treat just after it fell out

export function TreatBall() {
  const ball = useRef<Group>(null), treat = useRef<Group>(null), slots = useRef<InstancedMesh>(null), hole = useRef<Group>(null);
  const brown = useDisposable(() => std('#6b3f1d', 0.8), []);
  const top = useDisposable(() => new SphereGeometry(BR, 48, 24, 0, TAU, 0, Math.PI / 2), []);
  const bot = useDisposable(() => new SphereGeometry(BR, 48, 24, 0, TAU, Math.PI / 2, Math.PI / 2), []);
  const seam = useDisposable(() => new TorusGeometry(BR, 0.006, 8, 64).rotateX(Math.PI / 2), []);
  const lip = useDisposable(() => new TorusGeometry(0.05, 0.01, 8, 24), []);
  const shell = useDisposable(() => std('#4f52c8', 0.58, { side: DoubleSide }), []);
  const shell2 = useDisposable(() => std('#f08a24', 0.4, { side: DoubleSide }), []);
  const v = useMemo(() => new Vector3(), []);
  useLayoutEffect(() => {
    const im = slots.current, g = hole.current; if (!im || !g) return;
    const o = new Object3D();
    let n = 0;
    for (const lat of [-0.75, 0.75]) for (let i = 0; i < 8; i++) {
      const lon = ((i + (lat > 0 ? 0.5 : 0)) * TAU) / 8 + 0.2;
      o.position.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)).multiplyScalar(BR * 1.002);
      o.lookAt(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); im.setMatrixAt(n++, o.matrix);
    }
    g.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), HOLE);
    g.position.copy(HOLE).multiplyScalar(BR * 1.001);
    im.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame((s) => {
    const c = (s.clock.elapsedTime + STILL) % LOOP, x = xAt(c);
    if (ball.current) { ball.current.position.set(x, BR, 0); ball.current.rotation.z = -x / BR; } // rolling without slipping
    const tr = treat.current; if (!tr) return;
    if (c < T_DROP) { // still inside: rides in the ball's hole
      v.copy(HOLE).applyAxisAngle(Z_AXIS, -x / BR).multiplyScalar(BR * 0.7); tr.position.set(x + v.x, BR + v.y, v.z);
    } else treatAt(c - T_DROP, tr.position);
    tr.scale.setScalar(1 - smooth((c - (LOOP - 0.5)) / 0.4)); // picked up before the loop restarts
    tr.rotation.z = -tr.position.x / PR;
  });
  return (
    <>
      {[-1, 1].map((k) => (
        <group key={k} position={[k * (A + BR + 0.03), 0.08, 0]}>
          <Bx s={[0.06, 0.16, 0.44]} m={M.plaWhite} rad={0.015} />
          <Bx s={[0.012, 0.1, 0.4]} p={[-k * 0.034, 0, 0]} m={M.red} rad={0.004} />
        </group>
      ))}
      <group ref={ball} name={FOLLOW} position={[0, BR, 0]}>
        <mesh geometry={top} material={shell} />
        <mesh geometry={bot} material={shell2} />
        <mesh geometry={seam} material={M.plaWhite} />
        <instancedMesh ref={slots} args={[undefined, M.black, 16]} frustumCulled={false}><boxGeometry args={[0.07, 0.016, 0.012]} /></instancedMesh>
        <group ref={hole}>
          <mesh material={M.black}><circleGeometry args={[0.05, 24]} /></mesh>
          <mesh geometry={lip} material={M.plaWhite} />
        </group>
      </group>
      <group ref={treat} position={[0, BR, 0]}>
        <Ball r={PR} sc={[1.15, 0.85, 1]} m={brown} />
      </group>
    </>
  );
}

export const VIEWS: Record<string, View> = {
  wheel: { dir: [1.6, 0.8, 2.4], at: [0, 0.5, -0.04], half: [0.6, 0.58, 0.42], ground: 1.1 },
  treatball: { dir: [1.3, 0.9, 2.5], at: [0, 0.2, 0.05], half: [0.78, 0.26, 0.46], ground: 1.1, follow: 0.5 },
};
