// Propeller blade mesh as plain arrays (no three, so tests and shop routes can use it). Blades are lofted from thin cambered
// airfoil sections along the radius: chord tapers to a rounded tip and each section is twisted to the helix angle
// atan(pitch / (2 pi r)), so the root is steep and the tip shallow, like a real prop. z is the spin axis, thrust is +z.
// A prop that turns counter-clockwise (viewed from +z, rpm > 0) leads with the +y edge; `ccw: false` mirrors it.
export type PropSpec = { dia: number; blades: number; pitchIn: number; hubR: number; ccw: boolean; chord?: number /* max blade chord in mm, else 13% of the diameter */ };
export type PropMesh = { positions: Float32Array; index: Uint16Array };

const SECTIONS = 10; // along the radius
const RING = 8; // points per airfoil: 5 on top (leading edge to trailing edge), 3 on the way back along the bottom
const U = [0, 0.25, 0.5, 0.75, 1, 0.75, 0.5, 0.25];
const MAX_TWIST = (50 * Math.PI) / 180; // keeps the root from folding flat at tiny radii

export function propMesh({ dia, blades, pitchIn, hubR, ccw, chord }: PropSpec): PropMesh {
  const R = dia / 2, r0 = Math.min(hubR * 0.9, R * 0.5), pitch = pitchIn * 25.4;
  const cmax = chord ?? dia * 0.13, thick = dia * 0.012, camber = 0.06;
  const pos: number[] = [], idx: number[] = [];
  for (let b = 0; b < blades; b++) {
    const a = (b * 2 * Math.PI) / blades, ca = Math.cos(a), sa = Math.sin(a), base = pos.length / 3;
    for (let s = 0; s <= SECTIONS; s++) {
      const t = s / SECTIONS, r = r0 + t * (R - r0);
      const tip = t > 0.85 ? Math.sqrt(Math.max(1 - ((t - 0.85) / 0.15) ** 2, 0.04)) : 1; // rounded tip
      const c = cmax * (0.72 + 0.28 * Math.sin(Math.min(t / 0.8, 1) * Math.PI * 0.9)) * tip * (1 - 0.25 * t);
      const th = Math.min(Math.atan(pitch / (2 * Math.PI * r)), MAX_TWIST), ct = Math.cos(th), st = Math.sin(th);
      for (let k = 0; k < RING; k++) {
        const u = U[k], top = k < 5, shape = 4 * u * (1 - u);
        const zc = camber * shape * c + (top ? thick * shape : -0.3 * thick * shape); // cambered, flat-ish underside
        const s0 = (u - 0.3) * c; // chord distance from the pitch axis (30% back), positive towards the trailing edge
        const y = -s0 * ct + zc * st, z = -s0 * st + zc * ct; // leading edge is up: the blade throws air down
        const yy = ccw ? y : -y;
        pos.push(r * ca - yy * sa, r * sa + yy * ca, z);
      }
    }
    for (let s = 0; s < SECTIONS; s++) for (let k = 0; k < RING; k++) {
      const i = base + s * RING + k, j = base + s * RING + ((k + 1) % RING);
      const q = [i, j, j + RING, i + RING]; // ring neighbours: quad as two triangles
      if (ccw) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
    const tipRing = base + SECTIONS * RING; // close the tip
    for (let k = 1; k < RING - 1; k++) { if (ccw) idx.push(tipRing, tipRing + k + 1, tipRing + k); else idx.push(tipRing, tipRing + k, tipRing + k + 1); }
  }
  return { positions: new Float32Array(pos), index: new Uint16Array(idx) };
}

/** Blades, pitch (inches) and hub (mm) for a prop part: its own `prop` field, else inferred from the disc size. */
export function propSpecOf(size: readonly number[], prop?: { blades: number; pitchIn?: number; hubMm?: number }, rpm = 1) {
  const dia = Math.max(size[0], size[1]);
  const blades = prop?.blades ?? 3;
  const pitchIn = prop?.pitchIn ?? (dia / 25.4) * 0.8;
  const hubMm = prop?.hubMm ?? Math.max(dia * 0.2, 3);
  const chord = size[1] < size[0] / 4 ? size[1] : undefined; // a bar-like rotor (heli): its declared width is the chord
  return { dia, blades, pitchIn, hubR: (hubMm * 0.85) / 2, ccw: rpm >= 0, ...(chord ? { chord } : {}) };
}
