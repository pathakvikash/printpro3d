// The one card every category page and the home page use. Server component, no 3D: a static poster frame drawn at build time from the real print mesh
// (scripts/posters.ts), name, one spec line, the server's from price, two buttons. The poster file is optional: without it the icon tile shows.
import Link from 'next/link';
import Icon from '../Icon';
import { fromText } from '@/lib/productFacts';
import type { ProductSummary } from '@/lib/productData';
import { btnPrimary, btnSecondary, focusRing } from '../ui/kit';

export function Poster({ id, className = '', alt = '' }: { id: string; className?: string; alt?: string }) {
  return (
    <span aria-hidden={alt ? undefined : true} className={`relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-gray-100 text-gray-300 dark:bg-gray-900 dark:text-gray-700 ${className}`}>
      <Icon name="cube" className="h-12 w-12" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/models/poster/${id}.png`} alt={alt} width={640} height={480} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-contain p-3" />
    </span>
  );
}

export function PriceFrom({ price, size = 'md' }: { price: number | null; size?: 'md' | 'lg' }) {
  if (price == null) return <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Quote on request</span>;
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="text-xs text-gray-500 dark:text-gray-400">from</span>
      <span className={`font-semibold tabular-nums tracking-tight text-gray-900 dark:text-white ${size === 'lg' ? 'text-4xl' : 'text-2xl'}`}>{fromText(price).replace('from ', '')}</span>
    </span>
  );
}

export default function ProductCard({ p, photo }: { p: ProductSummary; photo?: string }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950">
      <Link href={p.href} tabIndex={-1} aria-hidden className="block">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" width={640} height={480} loading="lazy" className="aspect-[4/3] w-full object-cover" />
        ) : <Poster id={p.id} />}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{p.categoryLabel} · {p.group === 'Kits' ? 'Kit' : p.group === 'Configurable parts' ? 'Configurable' : 'Ready-made'}</p>
        <h3 className="text-base font-semibold text-gray-900 dark:text-white"><Link href={p.href} className={`hover:text-indigo-600 dark:hover:text-indigo-300 ${focusRing}`}>{p.name}</Link></h3>
        <PriceFrom price={p.fromPrice} />
        {p.specLine && <p className="text-sm text-gray-600 dark:text-gray-400">{p.specLine}</p>}
        <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
          <Link href={p.href} className={btnSecondary}>Details</Link>
          <Link href={`${p.href}#configure`} className={btnPrimary}>Quote</Link>
        </div>
      </div>
    </li>
  );
}

export function ProductGrid({ items, photos = {} }: { items: ProductSummary[]; photos?: Record<string, string> }) {
  return <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((p) => <ProductCard key={p.id} p={p} photo={photos[p.id]} />)}</ul>;
}
