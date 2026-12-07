// Small shared pieces of the visual system: one accent (indigo), a type scale, line icons, numbers as the focus. Server-safe, no state.
import Link from 'next/link';
import Icon, { type IconName } from '../Icon';
import { MATERIAL_COLORS } from '@/lib/materialColors';
import type { MaterialKey } from '@/lib/quote';

export const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';
const btn = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${focusRing}`;
export const btnPrimary = `${btn} bg-indigo-600 text-white hover:bg-indigo-500`;
export const btnSecondary = `${btn} border border-gray-300 bg-white text-gray-900 hover:border-indigo-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100`;

/** Small colour dot for a material; colours switch with the theme (.pp-dot in globals.css). */
export function MaterialDot({ name }: { name: MaterialKey }) {
  const c = MATERIAL_COLORS[name];
  return <span aria-hidden className="pp-dot mr-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full align-baseline" style={{ '--dot-l': c.light, '--dot-d': c.dark } as React.CSSProperties} />;
}

/** Text with a colour dot before each material name found in it (PLA, PETG, ABS, TPU). */
export function WithDots({ text }: { text: string }) {
  return <>{text.split(/\b(PLA|PETG|ABS|TPU)\b/).map((t, i) => (i % 2 ? <span key={i} className="whitespace-nowrap"><MaterialDot name={t as MaterialKey} />{t}</span> : t))}</>;
}

export function Eyebrow({ children, icon }: { children: React.ReactNode; icon?: IconName }) {
  return <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">{icon && <Icon name={icon} className="h-4 w-4" />}{children}</p>;
}

export function SectionHead({ id, eyebrow, title, lead, icon }: { id: string; eyebrow?: string; icon?: IconName; title: string; lead?: React.ReactNode }) {
  return (
    <header className="max-w-3xl">
      {eyebrow && <Eyebrow icon={icon}>{eyebrow}</Eyebrow>}
      <h2 id={id} className="mt-1 text-2xl font-semibold tracking-tight text-gray-900 dark:text-white sm:text-3xl">{title}</h2>
      {lead && <p className="mt-2 text-base text-gray-600 dark:text-gray-400">{lead}</p>}
    </header>
  );
}

/** The one label for every animated demo. They are simple models, never a flight or load test. */
export function DemoBadge({ className = '' }: { className?: string }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-500/40 dark:bg-indigo-500/10 dark:text-indigo-300 ${className}`}><Icon name="play" className="h-3 w-3" />Illustrative animation</span>;
}

/** Marks a section filled with sample data (src/lib/sampleBusiness.ts). Never shown in production. */
export function SampleBadge({ className = '' }: { className?: string }) {
  return <span className={`inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:border-amber-500/50 dark:bg-amber-500/10 dark:text-amber-300 ${className}`}>Sample details, not real</span>;
}

/** A row of big numbers with small labels (the key-number strip). */
export function StatStrip({ items, label }: { items: { label: string; value: string; icon?: IconName }[]; label: string }) {
  return (
    <dl aria-label={label} className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-gray-200 bg-gray-200 dark:border-gray-800 dark:bg-gray-800 sm:grid-cols-4">
      {items.map((i) => (
        <div key={i.label} className="bg-white p-4 dark:bg-gray-950 sm:p-5">
          {i.icon && <Icon name={i.icon} className="mb-2 h-5 w-5 text-indigo-600 dark:text-indigo-400" />}
          <dd className="text-xl font-semibold tabular-nums tracking-tight text-gray-900 dark:text-white sm:text-2xl"><WithDots text={i.value} /></dd>
          <dt className="mt-1 text-xs text-gray-600 dark:text-gray-400">{i.label}</dt>
        </div>
      ))}
    </dl>
  );
}

export function IconTile({ name }: { name: IconName }) {
  return <span aria-hidden className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300"><Icon name={name} className="h-5 w-5" /></span>;
}

export function ChipLinks({ items, label }: { items: { href: string; label: string; count?: number }[]; label: string }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((c) => (
        <Link key={c.href} href={c.href} className={`inline-flex min-h-10 items-center gap-2 rounded-full border border-gray-300 bg-white px-4 text-sm font-medium text-gray-800 hover:border-indigo-500 hover:text-indigo-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:hover:text-indigo-300 ${focusRing}`}>
          {c.label}{c.count !== undefined && <span className="tabular-nums text-xs text-gray-500 dark:text-gray-400">{c.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
