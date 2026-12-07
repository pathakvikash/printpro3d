import test from 'node:test';
import assert from 'node:assert/strict';
import { businessRows } from './businessDetails.ts';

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
