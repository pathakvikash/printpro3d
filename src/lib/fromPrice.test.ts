import test from 'node:test';
import assert from 'node:assert/strict';
import { fmtSize, partPrice, fromText, kitFacts, specLine, templateFacts } from './productFacts.ts';
import { MATERIALS, quote, type MaterialKey } from './quote.ts';
import { TEMPLATES, defaultCfg, normalizeCfg } from './templateDefs.ts';
import { priceTemplate } from './templates.ts';
import { productSummary } from './productData.ts';

const box = (x: number, y: number, z: number, volumeCm3: number) => ({ volumeCm3, sizeMm: { x, y, z } });

test('partPrice is quote() in the given material, null when the part does not fit the bed', () => {
  const s = box(60, 40, 10, 12);
  assert.equal(partPrice(s, 'PETG'), quote(s, 'PETG', 1).total);
  assert.equal(partPrice(box(400, 400, 400, 5), 'PLA'), null);
});

// regression: the from price used the cheapest material (ABS) while the cart charges the template's own material, so every PLA/PETG/TPU
// template showed a price lower than checkout. The card must show what priceTemplate (the order path) charges at the default config.
test('from price of a template equals what the cart charges for its default config (its own material, not the cheapest)', (t) => {
  const tpl = TEMPLATES.find((x) => x.id === 'rc-bumper')!;
  const s = productSummary(tpl.id)!;
  if (s.fromPrice == null) return t.skip('no build-step mesh here (run scripts/precompute-meshes.ts)');
  const charged = priceTemplate(tpl.id, normalizeCfg(tpl, defaultCfg(tpl)), 1).quote.total;
  assert.equal(s.fromPrice, charged);
  const cheapest = Math.min(...(Object.keys(MATERIALS) as MaterialKey[]).map((m) => quote(priceTemplate(tpl.id, normalizeCfg(tpl, defaultCfg(tpl)), 1).stats, m, 1).total));
  assert.ok(charged > cheapest, 'the test template is one where the cheapest material would undercut the charge');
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
