import test from 'node:test';
import assert from 'node:assert/strict';
import { boughtKind, type BoughtKind } from './boughtKind.ts';
import { propMesh, propSpecOf } from './propGeometry.ts';
import { KITS } from './kits.ts';

// every bought part of every kit's default assembly (and each variant's)
type P = { bought?: boolean; material?: string; id: string; label: string; shape?: 'box' | 'cylinder' };
const flat = (ks: typeof KITS): typeof KITS => ks.flatMap((k) => [k, ...flat(k.variants ?? [])]);
const kits = flat(KITS);
const bought = kits.flatMap((k) => (k.assembly?.() as P[] ?? []).filter((p) => p.bought || p.material === 'bought').map((p) => ({ kit: k.id, ...p, kind: boughtKind(p.label, p.id, p.shape) })));
const kindsOf = (kit: string) => bought.filter((b) => b.kit === kit).map((b) => b.kind);

// hand-picked: [label, id, shape, expected]
const CASES: [string, string, 'box' | 'cylinder' | undefined, BoughtKind][] = [
  ['Main motor (typical 8.5 mm coreless)', 'main-motor', 'cylinder', 'motor'],
  ['Main shaft (2 mm) and 2 bearings', 'main-shaft', 'cylinder', 'other'],
  ['Rotor blades', 'rotor-blades', undefined, 'prop'],
  ['N20 gear motor', 'motor-a', 'box', 'other'], // a box motor draws as a box, not a cylinder motor
  ['SG90 servo', 'servo', undefined, 'other'],
  ['ESP32 dev board', 'bought-esp32', 'box', 'board'],
  ['WS2812 LED strip (wound)', 'bought-led-strip', 'cylinder', 'other'],
  ['M3 x 8 screw', 'screw-1', 'cylinder', 'other'],
];

test('boughtKind picks the visual for known labels', () => {
  for (const [label, id, shape, want] of CASES) assert.equal(boughtKind(label, id, shape), want, label);
});

test('every kit assembly has bought parts, each resolving to a kind', () => {
  assert.ok(bought.length > 20);
  for (const b of bought) assert.ok(['motor', 'prop', 'board', 'battery', 'camera', 'other'].includes(b.kind), `${b.kit}: ${b.label}`);
});

test('whoop gets motors, 4 props, AIO, battery and camera', () => {
  const k = kindsOf('whoop-kit');
  assert.deepEqual([...new Set(k)].sort(), ['battery', 'board', 'camera', 'motor', 'prop']);
  assert.equal(k.filter((x) => x === 'prop').length, 4);
  assert.ok(k.filter((x) => x === 'motor').length >= 1);
});

test('every kit prop has real blade geometry: few triangles, finite, inside its disc, mirrored by spin', () => {
  const props = kits.flatMap((k) => (k.assembly?.() ?? []).filter((p) => p.bought && boughtKind(p.label, p.id, p.shape) === 'prop').map((p) => ({ kit: k.id, p })));
  assert.ok(props.length >= 9);
  for (const { kit, p } of props) {
    const sp = propSpecOf(p.size, p.prop, p.spin?.rpm), m = propMesh(sp);
    assert.ok(m.index.length / 3 <= 2000 && m.index.length > 0, `${kit} ${p.id} triangles`);
    assert.ok(m.positions.every(Number.isFinite), `${kit} ${p.id} finite`);
    let r = 0;
    for (let i = 0; i < m.positions.length; i += 3) r = Math.max(r, Math.hypot(m.positions[i], m.positions[i + 1]));
    assert.ok(r <= sp.dia / 2 + 0.05 && r > sp.dia / 2 - 1, `${kit} ${p.id} tip at the disc edge`);
    if (kit !== 'heli-kit') assert.ok(p.prop && p.prop.blades >= 2, `${kit} ${p.id} declares blades`);
  }
  const a = propMesh({ dia: 76.2, blades: 3, pitchIn: 3, hubR: 7, ccw: true }), b = propMesh({ dia: 76.2, blades: 3, pitchIn: 3, hubR: 7, ccw: false });
  assert.equal(a.index.length, b.index.length);
  assert.notDeepEqual(Array.from(a.positions), Array.from(b.positions));
});

test('rover: the TT motor sits in its cradle, clear of the mount base, and the servo bracket rests on the chassis', () => {
  const parts = kits.find((k) => k.id === 'rover-kit')!.assembly!();
  const by = (id: string) => parts.find((p) => p.id === id)!;
  const m = by('motor1'), mt = by('mount1'), ch = by('chassis'), sv = by('servo');
  assert.ok(m.position[2] + m.size[2] / 2 <= mt.position[2] + mt.size[2] / 2 + 1e-6, 'motor top is not above the mount top');
  const bx = sv.position[0] + sv.size[1] / 2; // bracket is turned 90 degrees about z: its x extent is size[1]
  assert.ok(bx <= ch.size[0] / 2, 'bracket stays over the chassis');
});
