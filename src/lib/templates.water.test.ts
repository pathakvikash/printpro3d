import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultCfg, normalizeCfg, templateById, type Cfg, type TemplateDef } from './templateDefs.ts';
import { parseCart, type CartLine } from './cart.ts';
import { buildTemplate, priceTemplate, templateOrderLine } from './templates.ts';
import { fitsBed, quote } from './quote.ts';
import { claim, topology } from './templates.testkit.ts';

const IDS = ['rc-boat-hull', 'paddle-boat', 'desk-catapult', 'gear-spinner', 'marble-run'];
const get = (id: string) => templateById(id)!;
const edge = (t: TemplateDef, pick: 'min' | 'max'): Cfg => Object.fromEntries(t.fields.map((f) => [f.key, f.type === 'range' ? f[pick] : f.default]));
const cfgOf = (id: string, o: Cfg) => { const t = get(id); return normalizeCfg(t, { ...defaultCfg(t), ...o }, true); };
const check = (id: string, cfg: Cfg) => {
  const { b, mesh, stats } = claim(get(id), cfg);
  const top = topology(mesh);
  assert.ok(fitsBed(stats.sizeMm), `${id} fits ${JSON.stringify(stats.sizeMm)}`);
  assert.deepEqual([top.pieces, top.genus], [b.parts, b.holes], `${id} ${JSON.stringify(cfg)}`);
  assert.ok(!/NaN|undefined|waterproof/i.test(b.description), b.description);
  return b;
};

test('water templates exist, default build closed and fit', () => {
  for (const id of IDS) check(id, defaultCfg(get(id)));
  for (const id of ['rc-boat-hull', 'paddle-boat']) assert.ok(/seal/i.test(get(id).blurb) && /buoyancy|floats/.test(get(id).blurb) && !/waterproof/i.test(get(id).blurb), id);
  assert.ok(/buoyancy/i.test(get('rc-boat-hull').blurb));
});

test('rc boat hull: catamaran, two halves, extremes', () => {
  const t = get('rc-boat-hull');
  for (const cfg of [
    cfgOf(t.id, { style: 'cat' }), cfgOf(t.id, { style: 'cat', split: 'two', len: 340, battery: 'l' }),
    cfgOf(t.id, { split: 'two', len: 340, battery: 'l', beam: 95 }), { ...edge(t, 'min') }, { ...edge(t, 'max') },
  ]) check(t.id, normalizeCfg(t, cfg, true));
  const two = check(t.id, cfgOf(t.id, { split: 'two', len: 300 }));
  assert.equal(two.parts, 2);
  assert.ok(two.description.includes('300 mm long') && /Two halves/.test(two.description));
  assert.ok(/catamaran/.test(buildTemplate(t, cfgOf(t.id, { style: 'cat' })).description));
  assert.ok(/set to 190 mm/.test(buildTemplate(t, cfgOf(t.id, { len: 300 })).description)); // one piece is limited
});

test('descriptions follow the config', () => {
  const p = get('paddle-boat'), c = get('desk-catapult'), g = get('gear-spinner'), m = get('marble-run');
  assert.ok(buildTemplate(p, cfgOf(p.id, { len: 150, paddles: '8' })).description.includes('8 paddles'));
  assert.ok(buildTemplate(c, cfgOf(c.id, { arm: 140 })).description.includes('140 mm throwing arm'));
  const gd = buildTemplate(g, cfgOf(g.id, { teeth: '20', second: 'no', weights: false })).description;
  assert.ok(gd.includes('20 spur teeth') && gd.includes('No second gear') && !gd.includes('lobes'), gd);
  const md = buildTemplate(m, cfgOf(m.id, { marble: '16', slope: 15, style: 'zigzag' })).description;
  assert.ok(md.includes('16 mm marble') && md.includes('15 degree') && md.includes('choking hazard') && md.includes('zigzag'), md);
});

test('every select option and bool flip builds', () => {
  for (const id of ['paddle-boat', 'desk-catapult', 'gear-spinner', 'marble-run']) {
    const t = get(id);
    for (const pick of ['min', 'max'] as const) check(id, normalizeCfg(t, edge(t, pick), true));
    for (const f of t.fields) {
      if (f.type === 'select') for (const o of f.options) check(id, cfgOf(id, { [f.key]: o.value }));
      if (f.type === 'bool') check(id, cfgOf(id, { [f.key]: !f.default }));
    }
  }
});

test('server price: recomputed from the config, bigger costs more, cart snaps', () => {
  for (const id of IDS) {
    const t = get(id);
    const lo = priceTemplate(id, normalizeCfg(t, edge(t, 'min'), true), 1);
    const hi = priceTemplate(id, normalizeCfg(t, edge(t, 'max'), true), 1);
    if (id !== 'gear-spinner') assert.ok(hi.quote.total > lo.quote.total, id);
    assert.equal(hi.quote.total, quote(hi.stats, t.material, 1).total);
    const line = templateOrderLine(t, defaultCfg(t), 2);
    assert.equal(line.total, quote(priceTemplate(id, defaultCfg(t), 2).stats, t.material, 2).total);
    const cl: CartLine = { kind: 'tpl', id, cfg: defaultCfg(t), qty: 1, unitPrice: 5 };
    assert.equal(parseCart([cl]).length, 1, id);
  }
  const t = get('marble-run');
  const l: CartLine = { kind: 'tpl', id: t.id, cfg: { ...defaultCfg(t), len: 143 }, qty: 1, unitPrice: 5 };
  assert.deepEqual(parseCart([l]).map((x) => x.kind === 'tpl' && x.cfg.len), [145]);
});
