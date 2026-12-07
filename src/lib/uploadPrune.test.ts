import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pruneUploads } from './uploadPrune.ts';
import { getBytes, putBytes, putJson } from './store.ts';

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'prune-'));
const name = (n: number) => `1790000000000-00000000-0000-0000-0000-${String(n).padStart(12, '0')}.stl`;
const old = (f: string) => utimesSync(path.join(process.env.DATA_DIR!, 'uploads', f), new Date('2026-01-01'), new Date('2026-01-01'));

test('prunes only old, unreferenced model uploads', async () => {
  const [stale, ordered, designed, fresh] = [1, 2, 3, 4].map(name);
  for (const f of [stale, ordered, designed, fresh]) {
    await putBytes('uploads', f, 'solid x');
    await putJson('uploads', `${f}.stats.json`, {});
    if (f !== fresh) old(f);
  }
  await putBytes('uploads', 'photo.png', 'x'); // not a model name: never touched
  old('photo.png');
  await putJson('orders', 'o.json', { lines: [{ file: ordered }] });
  await putJson('designs', 'd.json', { finalFile: designed });

  assert.equal(await pruneUploads(new Date('2026-12-08')), 1);
  assert.equal(await getBytes('uploads', stale), null);
  assert.equal(await getBytes('uploads', `${stale}.stats.json`), null);
  for (const f of [ordered, designed, fresh, 'photo.png']) assert.notEqual(await getBytes('uploads', f), null, f);
});
