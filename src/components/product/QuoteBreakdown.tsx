// Running price breakdown of the quote: the same quote() the server recomputes at checkout, shown line by line.
import { MATERIALS, MIN_ORDER, SETUP_FEE, quote, type MaterialKey, type MeshStats } from '@/lib/quote';

const inr = (n: number) => `₹${(Math.round(n * 100) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function QuoteBreakdown({ stats, material, qty }: { stats: MeshStats; material: MaterialKey; qty: number }) {
  const q = quote(stats, material, qty);
  const subtotal = SETUP_FEE + q.unitPrice * qty;
  const rows: [string, string][] = [
    [`Material: ${q.grams.toFixed(1)} g of ${material} at ₹${MATERIALS[material].rate} per gram`, `${inr(q.unitPrice)} each`],
    [`Quantity`, `× ${qty}`],
    ['Setup fee (once per model)', inr(SETUP_FEE)],
  ];
  if (subtotal < MIN_ORDER) rows.push([`Minimum order ${inr(MIN_ORDER)} applies`, inr(MIN_ORDER)]);
  return (
    <dl className="space-y-1.5 rounded-xl border border-gray-200 bg-white p-4 text-sm dark:border-gray-700 dark:bg-gray-950">
      <dt className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Price breakdown</dt>
      {rows.map(([a, b]) => <div key={a} className="flex justify-between gap-4"><dt className="text-gray-600 dark:text-gray-400">{a}</dt><dd className="tabular-nums text-gray-900 dark:text-gray-100">{b}</dd></div>)}
      <div className="flex justify-between gap-4 border-t border-gray-200 pt-2 font-semibold dark:border-gray-700"><dt>Estimated total</dt><dd className="tabular-nums">{inr(q.total)}</dd></div>
    </dl>
  );
}
