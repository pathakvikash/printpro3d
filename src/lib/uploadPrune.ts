// Owner cleanup: deletes model uploads that never became part of an order, request, design project or AI job. Server only.
import { del, getBytes, list, storedAt } from './store.ts';
import { OWNERS } from './fileAccess.ts';
import { validUploadName } from './uploadRules.ts';

export const UPLOAD_PRUNE_DAYS = 7;
// everything that can name an upload; names are random uuids, so a plain substring match is exact enough
const REFERRERS = ['orders', 'requests', 'designs', 'ai-jobs'];

/** Deletes model uploads (with stats sidecar and owner record) older than `days` that no order, request, design or AI job mentions. Returns how many. */
export async function pruneUploads(at = new Date(), days = UPLOAD_PRUNE_DAYS): Promise<number> {
  let refs = '';
  for (const ns of REFERRERS) for (const k of await list(ns)) refs += (await getBytes(ns, k))?.toString('utf8') ?? '';
  let n = 0;
  for (const name of await list('uploads')) {
    if (!validUploadName(name) || refs.includes(name)) continue;
    const when = await storedAt('uploads', name);
    if (!when || at.getTime() - when.getTime() <= days * 86_400_000) continue;
    await del('uploads', name);
    await del('uploads', `${name}.stats.json`);
    await del(OWNERS, `${name}.json`);
    n++;
  }
  return n;
}
