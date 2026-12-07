import test from 'node:test';
import assert from 'node:assert/strict';
import { KIT_HELI_KIT as K, HOLES, defaultConfig, partSizes, validate } from './heli-kit.ts';
import { fitsBed, meshStats, quote } from '../quote.ts';
import { analyzeMesh } from '../meshAnalysis.ts';
import { basePose, jointTransform } from '../assembly.ts';

const CONFIGS = {
  default: {},
  min: { len: 150, shaft: '2', servos: '2', servoClass: '1.7' },
  minThreeServos: { len: 150, shaft: '2', servos: '3', servoClass: '1.7' },
  max: { len: 220, shaft: '3', servos: '3', servoClass: '3.7' },
};
const built = Object.fromEntries(Object.entries(CONFIGS).map(([k, raw]) => {
  const cfg = validate({ ...defaultConfig(), ...raw }, true);
  return [k, { cfg, parts: K.printedParts.map((p) => ({ p, pos: p.build(cfg).attributes.position.array as Float32Array })) }];
}));

test('config: defaults, strict validation and the servo/length rule', () => {
  assert.deepEqual(validate(defaultConfig(), true), defaultConfig());
  assert.throws(() => validate({ ...defaultConfig(), len: 149 }, true));
  assert.throws(() => validate({ ...defaultConfig(), shaft: '4' }, true));
  assert.throws(() => validate({ ...defaultConfig(), nope: 1 }, true));
  assert.throws(() => validate({ ...defaultConfig(), servos: '3', servoClass: '3.7', len: 160 }, true));
  assert.equal(validate({ servos: '3', servoClass: '3.7', len: 160 }).servos, '2'); // lenient: drops to 2 servos
});

test('every printed part is one closed piece, fits the bed in its print orientation, and has the size and holes we state', () => {
  for (const [name, { cfg, parts }] of Object.entries(built)) {
    const expect: Record<string, number> = {
      'side-frame': HOLES.frameFixed + +cfg.servos, 'bearing-bridge': HOLES.bridgeBearing, canopy: HOLES.canopyVents + HOLES.canopyMast,
      'boom-clamp': HOLES.clamp, 'boom-holder': HOLES.holder, skid: HOLES.skid, 'servo-mount': HOLES.servoMount,
    };
    const want = partSizes(cfg);
    for (const { p, pos } of parts) {
      const tag = `${name}/${p.id}`;
      const st = meshStats(pos);
      assert.ok(st, `${tag} closed`);
      assert.ok(fitsBed(st.sizeMm), `${tag} fits the bed`);
      [st.sizeMm.x, st.sizeMm.y, st.sizeMm.z].forEach((v, i) => assert.ok(Math.abs(v - want[p.id][i]) < 0.6, `${tag} size ${i}: ${v} vs ${want[p.id][i]}`));
      const t = analyzeMesh(pos)!;
      assert.equal(t.pieces, 1, `${tag} pieces`);
      assert.equal(t.throughHoles, expect[p.id], `${tag} through holes`);
      let zmin = Infinity;
      for (let i = 2; i < pos.length; i += 3) zmin = Math.min(zmin, pos[i]);
      assert.ok(Math.abs(zmin) < 1e-3, `${tag} rests on z = 0`);
      assert.equal(p.qty(cfg), p.id === 'side-frame' || p.id === 'bearing-bridge' || p.id === 'skid' ? 2 : p.id === 'servo-mount' ? +cfg.servos : 1);
    }
  }
});

test('prices come only from the mesh through quote.ts, and a longer body costs more', () => {
  const cost = (k: keyof typeof built) => built[k].parts.reduce((s, { p, pos }) => s + quote(meshStats(pos)!, p.material, 1).unitPrice * p.qty(built[k].cfg), 0);
  assert.ok(cost('max') > cost('min') && cost('min') > 0);
});

test('assembly: unique ids, every printed part is placed qty times, sensible joints, spin and bought placeholders', () => {
  for (const [name, { cfg }] of Object.entries(built)) {
    const parts = K.assembly(cfg);
    const ids = parts.map((a) => a.id);
    assert.equal(new Set(ids).size, ids.length, `${name} unique ids`);
    for (const p of K.printedParts) assert.equal(parts.filter((a) => a.geometry === p.id).length, p.qty(cfg), `${name} ${p.id} placed qty times`);
    for (const a of parts) {
      assert.ok(a.size.every((v) => v > 0) && a.position.every(Number.isFinite) && a.explode.every(Number.isFinite), `${name} ${a.id}`);
      if (a.bought) assert.ok(a.material === 'bought' && a.geometry === undefined);
      else assert.ok(typeof a.geometry === 'string' && K.printedParts.some((p) => p.id === a.geometry && p.material === a.material), `${name} ${a.id} references a printed part`);
      if (a.joint) { assert.ok(a.joint.min <= 0 && a.joint.max >= 0 && a.joint.min >= -180 && a.joint.max <= 180 && a.joint.min < a.joint.max && Math.hypot(...a.joint.axis) > 0); }
      if (a.spin) assert.ok(Math.hypot(...a.spin.axis) > 0 && a.spin.rpm > 0);
    }
    assert.ok(parts.some((a) => a.joint) && parts.some((a) => a.spin && a.id === 'rotor-blades'), 'canopy hinge and spinning rotor');
    assert.equal(parts.filter((a) => a.id.startsWith('servo-mount-')).length, +cfg.servos);
    assert.equal(parts.filter((a) => /^servo-\d$/.test(a.id)).length, +cfg.servos);
    assert.ok(parts.find((a) => a.id === 'boom')!.size[2] > 20, 'boom has a length');
  }
});

test('blurb states the bought parts and its hole counts, with no prices or links', () => {
  const b = K.blurb;
  assert.match(b, /rotor head.*blades.*motors.*bought, never printed/i);
  for (const n of [HOLES.frameFixed, HOLES.canopyVents, HOLES.clamp, HOLES.holder]) assert.ok(b.includes(String(n)));
  assert.ok(!/[$₹]|https?:|\d+\s?(usd|inr)/i.test(b + K.boughtParts.map((x) => x.name + x.spec).join(' ')));
  assert.ok(K.boughtParts.length >= 8 && K.boughtParts.every((x) => x.typical === true && x.qty >= 1));
  assert.equal(K.category, 'Drone & RC');
});

test('rotor: flat tapered blades in proportion to the 12 mm hub, mast along z, clear of every printed plate', () => {
  for (const [name, { cfg }] of Object.entries(built)) {
    const parts = K.assembly(cfg);
    const blades = parts.find((a) => a.id === 'rotor-blades')!, shaft = parts.find((a) => a.id === 'main-shaft')!;
    const [span, chord, thick] = blades.size, hub = blades.prop!.hubMm!;
    assert.ok(span >= 100 && span <= 130, `${name} span ${span}`);
    assert.ok(chord >= 8 && chord <= 12 && thick <= 2 && span / hub < 12, `${name} chord/thickness/hub`);
    assert.ok((blades.prop!.pitchIn ?? 9) <= 0.2, `${name} nearly flat`);
    assert.deepEqual(blades.spin!.axis, [0, 0, 1]);
    assert.deepEqual(shaft.spin!.axis, [0, 0, 1]); // mast is vertical (z up)
    assert.ok(blades.position[0] === shaft.position[0] && blades.position[1] === shaft.position[1]);
    const bottom = blades.position[2] - thick / 2;
    for (const a of parts.filter((x) => x.geometry)) assert.ok(a.position[2] + a.size[a.rotation[0] === 90 ? 1 : 2] / 2 <= bottom, `${name} ${a.id} below the blades`); // plates turned 90 deg about x stand on their y edge
    const tr = parts.find((a) => a.id === 'tail-rotor')!;
    assert.ok(tr.size[0] <= 30 && tr.size[1] <= 4 && tr.rotation[0] === 90, `${name} small vertical tail rotor`);
  }
});

// Regression: the canopy used to be stacked ellipsoids that rendered as two dark lobes perched on the side frames, with the
// frames poking through. It must be one smooth dome over the frames, under the rotor.
test('canopy: one dome inside the airframe footprint, over the frames, clear of the rotor', () => {
  const hitUp = (tri: Float32Array, o: number[]) => { // does a +z ray from o hit any triangle?
    for (let i = 0; i < tri.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = tri.subarray(i, i + 9);
      const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(d) < 1e-12) continue;
      const u = ((by - cy) * (o[0] - cx) + (cx - bx) * (o[1] - cy)) / d, v = ((cy - ay) * (o[0] - cx) + (ax - cx) * (o[1] - cy)) / d;
      if (u < 0 || v < 0 || u + v > 1) continue;
      if (u * az + v * bz + (1 - u - v) * cz > o[2]) return true;
    }
    return false;
  };
  for (const [name, { cfg, parts }] of Object.entries(built)) {
    const asm = K.assembly(cfg), get = (id: string) => asm.find((a) => a.id === id)!;
    const can = get('canopy'), skid = get('skid-l'), fr = get('side-frame-l'), head = get('rotor-head'), blades = get('rotor-blades');
    const lo = can.position.map((v, i) => v - can.size[i] / 2), hi = can.position.map((v, i) => v + can.size[i] / 2);
    assert.ok(lo[0] >= -skid.size[0] / 2 && hi[0] <= skid.size[0] / 2, `${name} canopy within the skids lengthwise`);
    assert.ok(lo[2] >= fr.position[2] - fr.size[1] / 2 && can.size[1] <= 60, `${name} canopy rim on the frames, not too wide`);
    assert.ok(hi[2] <= head.position[2] - head.size[2] / 2 - 1, `${name} rotor head above the canopy`);
    assert.ok(blades.position[2] - blades.size[2] / 2 - hi[2] >= 10, `${name} blades 10 mm clear of the canopy`);
    assert.ok(Math.abs(get('main-shaft').position[0] - can.position[0]) < can.size[0] / 2, `${name} mast passes through the canopy`);
    // the viewer shows joints at fold 0 = joint.min: the canopy must be closed there (it used to sit tilted open 35 degrees),
    // and open by lifting its nose
    assert.deepEqual(jointTransform(can, can.joint!.min), basePose(can), `${name} canopy closed at fold 0`);
    assert.ok(jointTransform(can, can.joint!.max).position[2] > can.position[2], `${name} canopy opens upward`);

    // one lobe, dome up: the crest line along y = 0 rises once then falls (the mast opening is a gap, not a dip)
    const mesh = parts.find(({ p }) => p.id === 'canopy')!.pos, top = new Map<number, number>();
    for (let i = 0; i < mesh.length; i += 3) if (Math.abs(mesh[i + 1]) < 4) { const k = Math.round(mesh[i] / 4); top.set(k, Math.max(top.get(k) ?? 0, mesh[i + 2])); }
    const prof = [...top.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]), peak = prof.indexOf(Math.max(...prof));
    prof.forEach((z, i) => { if (i > 0 && i <= peak) assert.ok(z >= prof[i - 1] - 1.5, `${name} crest rises to the peak`); if (i > peak) assert.ok(z <= prof[i - 1] + 1.5, `${name} crest falls after the peak (no second lobe)`); });
    let wTop = 0, wRim = 0;
    for (let i = 0; i < mesh.length; i += 3) { const y = Math.abs(mesh[i + 1]); if (mesh[i + 2] < 1) wRim = Math.max(wRim, y); if (mesh[i + 2] > 0.9 * can.size[2]) wTop = Math.max(wTop, y); }
    assert.ok(wRim > 0.95 * can.size[1] / 2 && wTop < 0.3 * can.size[1], `${name} widest at the rim, narrow at the crest (not inverted)`);

    // every bit of the side frame above the rim and under the canopy is covered: a ray straight up from its outer face hits the canopy
    const world = new Float32Array(mesh.length);
    for (let i = 0; i < mesh.length; i++) world[i] = mesh[i] + (i % 3 === 2 ? lo[2] : can.position[i % 3]);
    const fm = parts.find(({ p }) => p.id === 'side-frame')!.pos, fz = fr.position[2];
    let checked = 0;
    for (let i = 0; i < fm.length; i += 3) {
      const x = fm[i], z = fm[i + 1] + fz; // frame lies in xy; assembled, its y is up
      if (x <= lo[0] + 0.5 || x >= hi[0] || z <= lo[2] + 0.5) continue;
      checked++;
      assert.ok(hitUp(world, [x, 17.2, z]) && hitUp(world, [x, -17.2, z]), `${name} frame at x ${x.toFixed(1)}, z ${z.toFixed(1)} is under the canopy`);
    }
    assert.ok(checked > 20, `${name} checked the frame under the canopy`);
  }
});
