// Deletes model uploads older than 7 days that never became part of an order, request, design project or AI job.
// Usage: npm run blobs:prune   (DATA_DIR, or Vercel Blob when BLOB_READ_WRITE_TOKEN is set in .env.local)
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.DATA_DIR ??= path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // the project root, not the caller's cwd
const { pruneUploads, UPLOAD_PRUNE_DAYS } = await import('../src/lib/uploadPrune.ts'); // after DATA_DIR is set

console.log(`Pruned ${await pruneUploads(new Date(), UPLOAD_PRUNE_DAYS)} unused upload(s) older than ${UPLOAD_PRUNE_DAYS} days.`);
