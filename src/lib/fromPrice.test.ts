import test from 'node:test';
import assert from 'node:assert/strict';
import { cheapestPrice, fmtSize, fromText, kitFacts, specLine, templateFacts } from './productFacts.ts';
import { MATERIALS, quote, type MaterialKey } from './quote.ts';
import { TEMPLATES, defaultCfg, normalizeCfg } from './templateDefs.ts';
import { priceTemplate } from './templates.ts';

const box = (x: number, y: number, z: number, volumeCm3: number) => ({ volumeCm3, sizeMm: { x, y, z } });

test('cheapestPrice is the minimum of quote() over every material, same as the server', () => {
  const s = box(60, 40, 10, 12);
  const c = cheapestPrice(s)!;
  const all = (Object.keys(MATERIALS) as MaterialKey[]).map((m) => quote(s, m, 1).total);
  assert.equal(c.total, Math.min(...all));
  assert.equal(quote(s, c.material, 1).total, c.total);
});

test('cheapestPrice is null for a part that does not fit the bed', () => {
  assert.equal(cheapestPrice(box(400, 400, 400, 5)), null);
});

test('from price of a real template equals priceTemplate at its default config in the cheapest material', () => {
  const t = TEMPLATES.find((x) => x.id === 'cable-clip' || x.id === 'spacer-set') ?? TEMPLATES[0];
  const { stats } = priceTemplate(t.id, normalizeCfg(t, defaultCfg(t)), 1);
  const c = cheapestPrice(stats)!;
  assert.ok(c.total >= 99, 'minimum order applies');
  assert.equal(c.total, Math.min(...(Object.keys(MATERIALS) as MaterialKey[]).map((m) => quote(stats, m, 1).total)));
});

test('templateFacts: pieces, size, material, weight come from the inputs; no stats means no size or weight', () => {
  const s = box(60, 40.04, 10, 12);
  const f = templateFacts({ pieces: 2, stats: s, material: 'PETG' });
  assert.deepEqual(f.map((x) => x.label), ['Printed pieces', 'Size at default settings', 'Material', 'Estimated weight']);
  assert.equal(f[0].value, '2 pieces');
  assert.equal(f[1].value, '60 × 40 × 10 mm');
  assert.equal(f[3].value, `about ${(Math.round(quote(s, 'PETG', 1).grams * 10) / 10)} g`);
  assert.deepEqual(templateFacts({ pieces: 1, stats: null, material: 'PLA' }).map((x) => x.value), ['1 piece', 'PLA']);
});

test('kitFacts omits what is unknown and dedupes materials', () => {
  const f = kitFacts({ pieces: 7, kinds: 3, materials: ['PLA', 'PLA', 'TPU'], largest: null, grams: null, bought: 4 });
  assert.deepEqual(f.map((x) => x.value), ['7 parts', 'PLA, TPU']);
});

test('specLine and fromText', () => {
  assert.equal(specLine([{ label: 'a', value: '1' }, { label: 'b', value: '2' }, { label: 'c', value: '3' }, { label: 'd', value: '4' }]), '1 | 2 | 3');
  assert.equal(fromText(1299), 'from ₹1,299');
  assert.equal(fromText(null), 'Quote on request');
  assert.equal(fmtSize({ x: 1, y: 2.25, z: 3 }), '1 × 2.3 × 3 mm');
});
