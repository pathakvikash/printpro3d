// Materials compared, from our own data: the words are materialInfo.ts, the price band is the per-gram rate in quote.ts. No measured values.
import { MATERIAL_INFO } from '@/lib/materialInfo';
import { MaterialDot } from '@/components/ui/kit';
import { MATERIALS, type MaterialKey } from '@/lib/quote';

export default function MaterialsTable({ id }: { id: string }) {
  const keys = Object.keys(MATERIALS) as MaterialKey[];
  const rates = keys.map((k) => MATERIALS[k].rate);
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
      <table aria-labelledby={id} className="w-full min-w-[36rem] text-left text-sm">
        <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-600 dark:bg-gray-900 dark:text-gray-400">
          <tr>{['Material', 'Strength', 'Flex', 'Heat', 'Price band'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-800 dark:bg-gray-950">
          {keys.map((k) => (
            <tr key={k}>
              <th scope="row" className="px-4 py-3 font-semibold text-gray-900 dark:text-white"><MaterialDot name={k} />{k}<span className="block pl-4 text-xs font-normal text-gray-600 dark:text-gray-400">{MATERIAL_INFO[k].use}</span></th>
              <td className="px-4 py-3 text-gray-800 dark:text-gray-200">{MATERIAL_INFO[k].strength}</td>
              <td className="px-4 py-3 text-gray-800 dark:text-gray-200">{MATERIAL_INFO[k].flexibility}</td>
              <td className="px-4 py-3 text-gray-800 dark:text-gray-200">{MATERIAL_INFO[k].heat}</td>
              <td className="px-4 py-3 tabular-nums text-gray-700 dark:text-gray-300"><span className="font-semibold text-gray-900 dark:text-white">₹{MATERIALS[k].rate}</span> per gram{MATERIALS[k].rate === Math.min(...rates) ? ' (lowest)' : MATERIALS[k].rate === Math.max(...rates) ? ' (highest)' : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
