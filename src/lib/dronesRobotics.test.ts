import test from 'node:test';
import assert from 'node:assert/strict';
import { HOBBY_DEMOS, HOBBY_PAGES, ROBOT_LEVELS } from './dronesRobotics.ts';
import { KIT_METAS } from './kitMeta.ts';
import { TEMPLATES } from './templateDefs.ts';
import { shopCat } from './catalog.ts';

for (const topic of ['drones', 'robotics'] as const) {
  test(`/${topic}: every kit and template exists, is in the shop and is listed once`, () => {
    const p = HOBBY_PAGES[topic];
    for (const id of p.kits) assert.ok(KIT_METAS.find((k) => k.id === id)?.hasAssembly, `kit ${id}`);
    for (const id of p.templates) assert.ok(TEMPLATES.some((t) => t.id === id) && shopCat(id), `template ${id}`);
    assert.equal(new Set(p.kits).size, p.kits.length);
    assert.equal(new Set(p.templates).size, p.templates.length);
  });
}

test('a kit is on one page only; drone kits are never on /robotics', () => {
  const both = HOBBY_PAGES.drones.kits.filter((k) => HOBBY_PAGES.robotics.kits.includes(k));
  assert.deepEqual(both, []);
});

test('robot levels cover every robotics kit once; every demo has a note and every page has demos', () => {
  const flat = ROBOT_LEVELS.flatMap((l) => l.kits);
  assert.deepEqual(flat, HOBBY_PAGES.robotics.kits);
  for (const t of ['drones', 'robotics'] as const) for (const [, title, note] of HOBBY_DEMOS[t]) assert.ok(title && note.length > 20);
  assert.ok(HOBBY_DEMOS.drones.length >= 5 && HOBBY_DEMOS.robotics.length >= 6);
});

test('multirotor frame: every arm count and prop keeps tip clearance and no prop sweeps over the centre plate', async () => {
  const { buildTemplate } = await import('./templates.ts');
  const { templateById, defaultCfg } = await import('./templateDefs.ts');
  const t = templateById('multirotor-frame')!;
  for (const arms of ['3', '4', '6']) for (const prop of ['31', '50.8', '76.2']) {
    const d = buildTemplate(t, { ...defaultCfg(t), arms, prop }).description;
    const R = Number(/reach ([\d.]+) mm/.exec(d)![1]), n = Number(arms), p = Number(prop);
    assert.ok(2 * R * Math.sin(Math.PI / n) - p >= 9.9, `${arms}/${prop}: tips ${d}`);
    assert.ok(R - p / 2 >= 22 - 0.05, `${arms}/${prop}: prop over the 44 mm plate (R ${R})`);
  }
});
