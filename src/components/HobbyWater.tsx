'use client';
// RC boat demo: deep-V hull on a rippling pond, V wake painted as foam into the water's vertex colours, prop spray. Animation only (not a
// physics result); procedural parts, no assets.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, SphereGeometry } from 'three';
import { Ball, Bx, Cy, FOLLOW, M, clamp, smooth, useDisposable, type View } from './HobbyKit';

const TAU = Math.PI * 2;
const A = 0.85, B = 0.5, W = TAU / 12, T0 = 3.2; // elliptical loop, 12 s per lap; T0 puts the still pose mid-lap with the wake already laid
const pathAt = (t: number) => ({ x: A * Math.sin(W * t), z: B * Math.cos(W * t) });
const headAt = (t: number) => Math.atan2(B * Math.sin(W * t), A * Math.cos(W * t)); // rotation about Y so local +x follows the path
const waveH = (x: number, z: number, t: number) => 0.012 * Math.sin(2.6 * x + 1.2 * t) + 0.01 * Math.sin(3.1 * z - t + 1.7 * x) + 0.006 * Math.sin(5.5 * x + 4.2 * z + 2.1 * t);

// ---------- water: a disc-shaped grid; heights and colours (foam, fade-out at the rim) are rewritten each frame ----------
const N = 56, RW = 1.9, NT = 22, DT = 0.16, AGE = NT * DT; // grid cells, pond radius, wake sources, seconds between them
function makeWater() {
  const n = N + 1, pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 4), base = new Float32Array(n * n * 3), idx: number[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (i / N) * 2 - 1, v = (j / N) * 2 - 1, k = j * n + i; // square to disc
    const x = u * Math.sqrt(1 - (v * v) / 2) * RW, z = v * Math.sqrt(1 - (u * u) / 2) * RW;
    base[k * 3] = x; base[k * 3 + 1] = z; base[k * 3 + 2] = Math.hypot(x, z) / RW;
    pos[k * 3] = x; pos[k * 3 + 2] = z;
    if (i < N && j < N) idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 4));
  geo.setIndex(idx);
  return { geo, base, n, dispose() { geo.dispose(); } };
}

// ---------- hull: stations from stern to bow; each is deck-port, chine-port, keel, chine-stbd, deck-stbd ----------
type P3 = [number, number, number];
const HL = 0.72;
function stations(n: number): P3[][] {
  const out: P3[][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = (u - 0.5) * HL, hb = 0.12 * Math.pow(1 - Math.pow(u, 2.4), 0.75);
    const keel = -0.075 + 0.1 * Math.pow(u, 2.2), deck = 0.05 + 0.035 * Math.pow(u, 3), chine = keel + (deck - keel) * 0.42;
    out.push([[x, deck, -hb], [x, chine, -hb * 0.78], [x, keel, 0], [x, chine, hb * 0.78], [x, deck, hb]]);
  }
  return out;
}
function hullGeometries() {
  const st = stations(16), pos: number[] = [], dk: number[] = [];
  const tri = (out: number[], a: P3, b: P3, c: P3) => out.push(...a, ...b, ...c);
  const quad = (out: number[], a: P3, b: P3, c: P3, d: P3) => { tri(out, a, b, c); tri(out, a, c, d); };
  for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < 4; j++) quad(pos, st[i][j], st[i + 1][j], st[i + 1][j + 1], st[i][j + 1]);
  const s0 = st[0], mid: P3 = [s0[0][0], (s0[0][1] + s0[2][1]) / 2, 0]; // transom
  for (let j = 0; j < 4; j++) tri(pos, mid, s0[j], s0[j + 1]);
  for (let i = 0; i < st.length - 1; i++) { // deck with a slight crown
    const row = (s: P3[]): P3[] => [[s[0][0], s[0][1], s[0][2] * 0.97], [s[0][0], s[0][1] + 0.008 * (-s[0][2] / 0.12), 0], [s[4][0], s[4][1], s[4][2] * 0.97]];
    const a = row(st[i]), b = row(st[i + 1]);
    for (let j = 0; j < 2; j++) quad(dk, a[j], b[j], b[j + 1], a[j + 1]);
  }
  const mk = (p: number[]) => { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
  const hull = mk(pos), deck = mk(dk);
  return { hull, deck, dispose() { hull.dispose(); deck.dispose(); } };
}

export function Boat() {
  const root = useRef<Group>(null), prop = useRef<Group>(null), rud = useRef<Group>(null), ant = useRef<Group>(null), spray = useRef<InstancedMesh>(null);
  const water = useDisposable(makeWater, []);
  const hull = useDisposable(hullGeometries, []);
  const mats = useDisposable(() => {
    const hullM = M.petgOrange.clone(), deckM = M.plaWhite.clone();
    hullM.side = DoubleSide; deckM.side = DoubleSide;
    const waterM = new MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.14, metalness: 0.05, depthWrite: false, side: DoubleSide });
    const sprayM = new MeshBasicMaterial({ color: '#f2fbff', transparent: true, opacity: 0.85 });
    return { hullM, deckM, waterM, sprayM, dispose() { hullM.dispose(); deckM.dispose(); waterM.dispose(); sprayM.dispose(); } };
  }, []);
  const dropGeo = useDisposable(() => new SphereGeometry(0.016, 6, 5), []);
  const sc = useDisposable(() => ({ sx: new Float32Array(NT + 1), sz: new Float32Array(NT + 1), sr: new Float32Array(NT + 1), sg: new Float32Array(NT + 1), sa: new Float32Array(NT + 1), o: new Object3D(), dispose() {} }), []);

  useFrame((s) => {
    const t = s.clock.elapsedTime + T0, p = pathAt(t), ry = headAt(t), cr = Math.cos(ry), sr = Math.sin(ry);
    const g = root.current;
    if (g) {
      g.rotation.order = 'YXZ';
      g.position.set(p.x, waveH(p.x, p.z, t) + 0.012, p.z);
      g.rotation.set(0.08 + 0.02 * Math.sin(t * 1.7), ry, 0.035 + 0.012 * Math.sin(t * 2.3 + 1)); // outward lean in the turn, bow a little up
    }
    if (prop.current) prop.current.rotation.x = t * 60;
    if (rud.current) rud.current.rotation.y = 0.2 + 0.05 * Math.sin(t * 1.1);
    if (ant.current) ant.current.rotation.z = -0.12 + 0.05 * Math.sin(t * 3.1);

    // wake sources: the stern's past positions (ring radius grows with age = the V), plus the bow wave
    for (let k = 0; k < NT; k++) {
      const a = k * DT, q = pathAt(t - a), h = headAt(t - a);
      sc.sx[k] = q.x - 0.34 * Math.cos(h); sc.sz[k] = q.z + 0.34 * Math.sin(h);
      sc.sr[k] = 0.03 + 0.16 * a; sc.sg[k] = 0.04 + 0.025 * a; sc.sa[k] = Math.pow(1 - a / AGE, 1.3);
    }
    sc.sx[NT] = p.x + 0.3 * cr; sc.sz[NT] = p.z - 0.3 * sr; sc.sr[NT] = 0.1; sc.sg[NT] = 0.05; sc.sa[NT] = 0.6;
    const { geo, base, n } = water, pa = geo.attributes.position, ca = geo.attributes.color;
    for (let k = 0; k < n * n; k++) {
      const x = base[k * 3], z = base[k * 3 + 1], rad = base[k * 3 + 2];
      let f = 0;
      for (let j = 0; j <= NT; j++) {
        const dx = x - sc.sx[j], dz = z - sc.sz[j], d2 = dx * dx + dz * dz, lim = sc.sr[j] + 3 * sc.sg[j];
        if (d2 > lim * lim) continue;
        const d = Math.sqrt(d2), e = (d - sc.sr[j]) / sc.sg[j], v = sc.sa[j] * (Math.exp(-e * e) + 0.6 * Math.exp(-d2 / 0.0049));
        if (v > f) f = v;
      }
      f = smooth(Math.min(1, f));
      const h = waveH(x, z, t), lum = 0.85 + clamp(h * 9, -0.3, 0.5), edge = 1 - smooth((rad - 0.62) / 0.38);
      pa.setY(k, h + 0.012 * f);
      ca.setXYZW(k, 0.03 * lum + 0.92 * f, 0.36 * lum + 0.62 * f, 0.46 * lum + 0.54 * f, (0.7 + 0.25 * f) * edge);
    }
    pa.needsUpdate = true; ca.needsUpdate = true; geo.computeVertexNormals();

    const im = spray.current;
    if (im) for (let i = 0; i < 16; i++) { // drops thrown up and back from the prop, in the boat's own frame
      const r = (i * 0.618) % 1, ph = (t * 2.2 + i / 16) % 1;
      sc.o.position.set(-0.5 - 0.2 * ph - 0.04 * r, 0.1 * Math.sin(Math.PI * ph) * (0.6 + r * 0.6) - 0.02, (r - 0.5) * 0.14 * (0.3 + ph));
      sc.o.scale.setScalar((1 - 0.6 * ph) * (0.6 + 0.8 * r)); sc.o.updateMatrix(); im.setMatrixAt(i, sc.o.matrix);
    }
    if (im) im.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <mesh geometry={water.geo} material={mats.waterM} renderOrder={1} />
      <group ref={root} name={FOLLOW}>
        <mesh geometry={hull.hull} material={mats.hullM} />
        <mesh geometry={hull.deck} material={mats.deckM} />
        <Bx s={[0.22, 0.014, 0.11]} p={[-0.05, 0.06, 0]} m={M.plaIndigo} rad={0.004} />
        <Bx s={[0.02, 0.018, 0.04]} p={[0.06, 0.07, 0]} m={M.alu} rad={0.004} />
        <Bx s={[0.12, 0.05, 0.1]} p={[0.17, 0.083, 0]} m={M.glass} rad={0.02} />
        <Bx s={[0.125, 0.01, 0.105]} p={[0.17, 0.062, 0]} m={M.carbon} rad={0.004} />
        <Cy r={0.012} h={0.02} p={[-0.24, 0.058, 0]} m={M.black} />
        <group ref={ant} position={[-0.24, 0.066, 0]}>
          <Cy r={0.0025} top={0.0015} h={0.26} p={[0, 0.13, 0]} m={M.black} seg={6} />
          <Ball r={0.007} p={[0, 0.265, 0]} m={M.red} />
        </group>
        <Cy r={0.021} h={0.07} p={[-0.405, -0.07, 0]} rot={[0, 0, Math.PI / 2]} m={M.alu} seg={16} />
        <Bx s={[0.025, 0.05, 0.012]} p={[-0.37, -0.055, 0]} m={M.carbon} />
        <Cy r={0.007} h={0.07} p={[-0.45, -0.07, 0]} rot={[0, 0, Math.PI / 2]} m={M.steel} seg={8} />
        <group ref={prop} position={[-0.485, -0.07, 0]}>
          <Cy r={0.012} h={0.03} rot={[0, 0, Math.PI / 2]} m={M.gold} seg={10} />
          {[0, 1, 2].map((i) => <group key={i} rotation={[(i * TAU) / 3, 0, 0]}><Bx s={[0.012, 0.07, 0.022]} p={[0, 0.04, 0]} r={[0.6, 0, 0]} m={M.gold} /></group>)}
        </group>
        <group ref={rud} position={[-0.52, -0.01, 0]}>
          <Cy r={0.004} h={0.05} p={[0, 0.02, 0]} m={M.steel} seg={6} />
          <Bx s={[0.055, 0.09, 0.008]} p={[-0.025, -0.045, 0]} m={M.carbon} rad={0.003} />
        </group>
        <instancedMesh ref={spray} args={[dropGeo, mats.sprayM, 16]} frustumCulled={false} />
      </group>
    </>
  );
}

export const VIEWS: Record<string, View> = {
  boat: { follow: 0.55, dir: [0.8, 1.1, 2.4], at: [0, 0.04, 0], half: [0.95, 0.22, 0.75], ground: 0 },
};
