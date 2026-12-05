import test from 'node:test';
import assert from 'node:assert/strict';
import { PALETTE, colorsKey, defaultColor, mainPartId, parseColors } from './palette.ts';

test('palette has the eight colours with hex values', () => {
  assert.equal(PALETTE.length, 8);
  assert.ok(PALETTE.every((p) => /^#[0-9A-F]{6}$/.test(p.hex)));
});

test('parseColors validates colours and (server) part ids', () => {
  assert.equal(parseColors(undefined), undefined);
  assert.equal(parseColors({}), undefined);
  assert.deepEqual(parseColors({ frame: 'red' }, ['frame', 'arm']), { frame: 'red' });
  assert.throws(() => parseColors({ frame: 'pink' }, ['frame']), /colour/);
  assert.throws(() => parseColors({ nope: 'red' }, ['frame']), /unknown part/);
  assert.throws(() => parseColors({ '../x': 'red' }), /unknown part/);
  assert.throws(() => parseColors(['red']), /object/);
  assert.equal(colorsKey({ b: 'red', a: 'blue' }), colorsKey({ a: 'blue', b: 'red' }));
});

test('default colours: main and frame-like parts orange, others charcoal', () => {
  const parts = [{ id: 'a', label: 'Plate', size: [50, 50, 3], material: 'PLA' }, { id: 'b', label: 'Arm', size: [10, 10, 3], material: 'PLA' }, { id: 'c', label: 'Clip', size: [5, 5, 3], material: 'PLA' }, { id: 'm', label: 'Motor', size: [90, 90, 9], material: 'bought' }];
  const main = mainPartId(parts);
  assert.equal(main, 'a'); // bought parts never main
  assert.deepEqual(parts.map((p) => defaultColor(p, main)), ['orange', 'orange', 'charcoal', 'charcoal']);
});
