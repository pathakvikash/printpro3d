// Owner-supplied business details. Every field comes from the environment and is empty until the owner sets it; the UI renders a row only when
// it has a value. Never put a default here: GSTIN, address, phone, delivery, returns and payment text must be the owner's real words.
//   NEXT_PUBLIC_BUSINESS_NAME, _BUSINESS_CITY, _GSTIN, _PHONE, _WHATSAPP_NUMBER (see contact.ts), and:
//   NEXT_PUBLIC_BUSINESS_ADDRESS, NEXT_PUBLIC_DELIVERY_INFO, NEXT_PUBLIC_RETURNS_INFO, NEXT_PUBLIC_PAYMENT_METHODS
import { SAMPLE_BUSINESS, samplesAllowed } from './sampleBusiness.ts';

export type DetailRow = { label: string; value: string; href?: string };
type Src = { name: string; city: string; gstin: string; phone: string; whatsapp: string; address: string; delivery: string; returns: string; payments: string };

const e = (v: string | undefined) => (v ?? '').trim();
// NEXT_PUBLIC_* must be literal property reads so Next inlines them
export const detailsFromEnv = (): Src => ({
  name: e(process.env.NEXT_PUBLIC_BUSINESS_NAME), city: e(process.env.NEXT_PUBLIC_BUSINESS_CITY), gstin: e(process.env.NEXT_PUBLIC_GSTIN),
  phone: e(process.env.NEXT_PUBLIC_PHONE), whatsapp: e(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER).replace(/\D/g, ''),
  address: e(process.env.NEXT_PUBLIC_BUSINESS_ADDRESS), delivery: e(process.env.NEXT_PUBLIC_DELIVERY_INFO), returns: e(process.env.NEXT_PUBLIC_RETURNS_INFO), payments: e(process.env.NEXT_PUBLIC_PAYMENT_METHODS),
});

/** The rows to show, in order; empty when the owner has set nothing. */
export function businessRows(d: Src = detailsFromEnv()): DetailRow[] {
  const rows: DetailRow[] = [];
  if (d.name) rows.push({ label: 'Business', value: d.name });
  if (d.gstin) rows.push({ label: 'GSTIN', value: d.gstin });
  if (d.address || d.city) rows.push({ label: 'Address', value: [d.address, d.city].filter(Boolean).join(', ') });
  if (d.phone) rows.push({ label: 'Phone', value: d.phone, href: `tel:${d.phone.replace(/[^\d+]/g, '')}` });
  if (d.whatsapp) rows.push({ label: 'WhatsApp', value: `+${d.whatsapp}`, href: `https://wa.me/${d.whatsapp}` });
  if (d.delivery) rows.push({ label: 'Delivery', value: d.delivery });
  if (d.returns) rows.push({ label: 'Returns', value: d.returns });
  if (d.payments) rows.push({ label: 'Payment methods', value: d.payments });
  return rows;
}

/** What the footer shows: the real rows when any is set (real env wins); otherwise the samples, outside production only; otherwise nothing. */
export function businessSection(d: Src = detailsFromEnv(), allowSamples = samplesAllowed()): { rows: DetailRow[]; sample: boolean } {
  const rows = businessRows(d);
  if (rows.length) return { rows, sample: false };
  if (!allowSamples) return { rows: [], sample: false };
  return { rows: businessRows(SAMPLE_BUSINESS).map(({ label, value }) => ({ label, value })), sample: true }; // no tel: links to fake numbers
}
