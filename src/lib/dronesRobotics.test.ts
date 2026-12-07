import test from 'node:test';
import assert from 'node:assert/strict';
import { HOBBY_PAGES } from './dronesRobotics.ts';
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
