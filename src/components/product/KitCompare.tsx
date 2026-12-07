// Kit compare table: one row per kit, numbers only from computed data. Scrolls sideways on a phone.
import Link from 'next/link';
import { fromText, type Fact } from '@/lib/productFacts';
import type { ProductSummary } from '@/lib/productData';
import { WithDots, focusRing } from '../ui/kit';

const fact = (p: ProductSummary, label: string): string => p.facts.find((f: Fact) => f.label === label)?.value ?? '–';

export default function KitCompare({ kits, id }: { kits: ProductSummary[]; id: string }) {
  if (kits.length < 2) return null;
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
      <table aria-labelledby={id} className="w-full min-w-[40rem] text-left text-sm">
        <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-600 dark:bg-gray-900 dark:text-gray-400">
          <tr>{['Kit', 'Printed parts', 'Largest part', 'Material', 'Bought separately', 'From'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-800 dark:bg-gray-950">
          {kits.map((k) => (
            <tr key={k.id}>
              <th scope="row" className="px-4 py-3 font-semibold text-gray-900 dark:text-white"><Link href={k.href} className={`hover:text-indigo-600 dark:hover:text-indigo-300 ${focusRing}`}>{k.name}</Link></th>
              <td className="px-4 py-3 text-gray-800 dark:text-gray-200 tabular-nums">{k.pieces}</td>
              <td className="px-4 py-3 text-gray-800 dark:text-gray-200 tabular-nums">{fact(k, 'Largest part')}</td>
              <td className="px-4 py-3 text-gray-800 dark:text-gray-200"><WithDots text={fact(k, 'Material')} /></td>
              <td className="px-4 py-3 text-gray-800 dark:text-gray-200 tabular-nums">{k.bought} items</td>
              <td className="px-4 py-3 font-semibold tabular-nums text-gray-900 dark:text-white">{fromText(k.fromPrice).replace('from ', '')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
