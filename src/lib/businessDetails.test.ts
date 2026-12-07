import test from 'node:test';
import assert from 'node:assert/strict';
import { businessRows, businessSection } from './businessDetails.ts';

const blank = { name: '', city: '', gstin: '', phone: '', whatsapp: '', address: '', delivery: '', returns: '', payments: '' };

test('nothing set means no rows at all (the section does not render)', () => {
  assert.deepEqual(businessRows(blank), []);
});

test('only filled fields render, in a fixed order, with links for phone and WhatsApp', () => {
  const rows = businessRows({ ...blank, gstin: '22AAAAA0000A1Z5', phone: '+91 98765 43210', whatsapp: '919876543210', returns: 'x' });
  assert.deepEqual(rows.map((r) => r.label), ['GSTIN', 'Phone', 'WhatsApp', 'Returns']);
  assert.equal(rows[1].href, 'tel:+919876543210');
  assert.equal(rows[2].href, 'https://wa.me/919876543210');
});

const dev = { VERCEL_ENV: undefined, NODE_ENV: 'development' };
test('samples: shown in dev and Vercel preview when nothing is set, flagged as sample, no links to fake numbers', async () => {
  const { samplesAllowed } = await import('./sampleBusiness.ts');
  assert.equal(samplesAllowed(dev), true);
  assert.equal(samplesAllowed({ VERCEL_ENV: 'preview', NODE_ENV: 'development' }), true);
  const s = businessSection(blank, samplesAllowed(dev));
  assert.equal(s.sample, true);
  assert.ok(s.rows.some((r) => r.label === 'GSTIN' && r.value === '00AAAAA0000A0Z0'));
  assert.ok(s.rows.every((r) => !r.href));
});

test('samples: never in production with env unset, the section stays hidden', async () => {
  const { samplesAllowed } = await import('./sampleBusiness.ts');
  assert.equal(samplesAllowed({ VERCEL_ENV: 'production', NODE_ENV: 'development' }), false);
  assert.equal(samplesAllowed({ VERCEL_ENV: undefined, NODE_ENV: 'production' }), false);
  assert.deepEqual(businessSection(blank, samplesAllowed({ VERCEL_ENV: 'production', NODE_ENV: 'production' })), { rows: [], sample: false });
});

test('samples: real env wins, even outside production, and no sample row is mixed in', () => {
  const s = businessSection({ ...blank, gstin: '10ABCDE1234F1Z5' }, true);
  assert.equal(s.sample, false);
  assert.deepEqual(s.rows.map((r) => r.value), ['10ABCDE1234F1Z5']);
});
