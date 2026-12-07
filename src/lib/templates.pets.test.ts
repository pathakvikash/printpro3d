import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultCfg, normalizeCfg, templateById, cfgKey, type Cfg, type TemplateDef } from './templateDefs.ts';
import { parseCart, lineTotal, type CartLine } from './cart.ts';
import { priceTemplate, templateOrderLine } from './templates.ts';
import { fitsBed, quote } from './quote.ts';
import { claim, topology } from './templates.testkit.ts';

const IDS = ['robot-hand', 'writing-arm', 'hamster-house', 'treat-ball', 'hamster-wheel'];
const PETS = ['hamster-house', 'treat-ball', 'hamster-wheel'];
const get = (id: string) => templateById(id)!;
const edge = (t: TemplateDef, pick: 'min' | 'max'): Cfg => Object.fromEntries(t.fields.map((f) => [f.key, f.type === 'range' ? f[pick] : f.default]));

function check(t: TemplateDef, raw: Cfg) {
  const cfg = normalizeCfg(t, raw, true);
  const { b, mesh, stats } = claim(t, cfg);
  const top = topology(mesh);
  const label = `${t.id} ${cfgKey(t, cfg)}`;
  assert.ok(fitsBed(stats.sizeMm), `${label} fits ${JSON.stringify(stats.sizeMm)}`);
  assert.ok(Math.max(stats.sizeMm.x, stats.sizeMm.y) <= 220, `${label} footprint within 220`);
  assert.deepEqual([top.pieces, top.genus], [b.parts, b.holes], label);
  assert.ok(!/NaN|undefined/.test(b.description), label);
  return b;
}

for (const id of IDS) {
  test(`${id}: defaults, extremes, every option and flip build closed, fit and match`, () => {
    const t = get(id);
    check(t, defaultCfg(t)); check(t, edge(t, 'min')); check(t, edge(t, 'max'));
    for (const f of t.fields) {
      if (f.type === 'select') for (const o of f.options) check(t, { ...defaultCfg(t), [f.key]: o.value });
      if (f.type === 'bool') check(t, { ...defaultCfg(t), [f.key]: !f.default });
    }
  });
}

test('descriptions follow the config', () => {
  const h = get('robot-hand');
  assert.ok(check(h, { ...defaultCfg(h), size: 190, seg: '2', thumb: 'left' }).description.match(/about 190 mm long[\s\S]*on the left edge[\s\S]*4 fingers of 2 link bars/));
  const a = get('writing-arm');
  assert.ok(check(a, { ...defaultCfg(a), reach: 200, pen: '12', lift: false }).description.match(/200 mm of reach[\s\S]*12 mm pen[\s\S]*no pen-lift/));
  assert.equal(check(a, { ...defaultCfg(a), lift: true }).parts, 4);
  const w = get('hamster-wheel');
  assert.ok(check(w, { ...defaultCfg(w), d: 140 }).description.includes('140 mm across'));
  const ball = get('treat-ball');
  assert.ok(check(ball, { ...defaultCfg(ball), hole: 16 }).description.includes('16 mm treat hole'));
});

test('pet copy: PETG, gnawing, disclaimer, and no safety claim anywhere', () => {
  for (const id of PETS) {
    const t = get(id);
    assert.equal(t.material, 'PETG');
    const texts = [t.blurb, check(t, defaultCfg(t)).description];
    for (const x of texts) {
      assert.ok(!/certified/i.test(x), `${id}: no certification claim`);
      assert.ok(!/(food|pet)[- ]safe/i.test(x.replace(/not (a )?food-safe or pet-safe/gi, '')), `${id}: no positive safety claim: ${x}`);
    }
    assert.ok(/gnaw/i.test(t.blurb) && /PETG/.test(t.blurb), id);
    if (id !== 'hamster-wheel') assert.ok(/not a?\s*food-safe/i.test(t.blurb) && /no small detachable parts/i.test(t.blurb), id);
  }
  assert.ok(/Syrian/.test(get('hamster-wheel').blurb) && /28 cm/.test(get('hamster-wheel').blurb));
  assert.ok(/not included/.test(get('robot-hand').blurb) && /not included|yours/.test(get('writing-arm').blurb));
});

test('server pricing matches quote() on the server mesh and grows with size', () => {
  const bigger: Record<string, Cfg> = { 'robot-hand': { size: 190 }, 'writing-arm': { reach: 200 }, 'hamster-house': { l: 170, w: 100, h: 110 }, 'treat-ball': { d: 105 }, 'hamster-wheel': { d: 140, width: 45 } };
  for (const id of IDS) {
    const t = get(id);
    const cfg = normalizeCfg(t, defaultCfg(t), true);
    const p = priceTemplate(id, cfg, 2);
    assert.equal(templateOrderLine(t, cfg, 2).total, quote(p.stats, t.material, 2).total, id);
    const big = normalizeCfg(t, { ...defaultCfg(t), ...bigger[id] }, true);
    assert.ok(templateOrderLine(t, big, 1).total > templateOrderLine(t, cfg, 1).total, `${id} bigger costs more`);
  }
});

test('cart parse accepts and snaps them', () => {
  for (const id of IDS) {
    const t = get(id);
    const f = t.fields.find((x) => x.type === 'range')! as Extract<typeof t.fields[number], { type: 'range' }>;
    const lines = parseCart([{ kind: 'tpl', id, cfg: { ...defaultCfg(t), [f.key]: f.min + f.step * 0.4 }, qty: 1, unitPrice: 5 }]) as CartLine[];
    assert.equal(lines.length, 1, id);
    assert.equal((lines[0] as { cfg: Cfg }).cfg[f.key], f.min, `${id} snapped`);
    assert.ok((lineTotal(lines[0]!) ?? 0) > 0, id);
  }
});
