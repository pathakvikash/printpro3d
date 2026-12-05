'use client';
// Customise panel pieces for the kit page: colour swatches, the selected-part panel, and the phone bottom sheet.
// Pure UI, no three: it only receives what KitShop knows (it must stay out of the static /shop graph).
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PALETTE, type PaletteKey } from '@/lib/palette';

export function useIsPhone() {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const q = window.matchMedia('(max-width: 767px)');
    const f = () => setPhone(q.matches);
    f();
    q.addEventListener('change', f);
    return () => q.removeEventListener('change', f);
  }, []);
  return phone;
}

const small = 'text-xs text-gray-500 dark:text-gray-400';
const pill = 'inline-flex min-h-9 items-center justify-center rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium text-gray-800 hover:border-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100';

/** Eight typical filament colours. `value` undefined = none of them is chosen. */
export function Swatches({ value, onPick, label }: { value?: PaletteKey; onPick: (k: PaletteKey) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {PALETTE.map((c) => (
        <button key={c.key} type="button" role="radio" aria-checked={value === c.key} aria-label={c.label} title={c.label} onClick={() => onPick(c.key)}
          className={`h-9 w-9 rounded-full border-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${value === c.key ? 'border-indigo-600 ring-2 ring-indigo-300 dark:ring-indigo-700' : 'border-gray-300 dark:border-gray-600'}`}
          style={{ backgroundColor: c.hex }} />
      ))}
    </div>
  );
}

export const ColorCaption = () => <p className={small}>Typical colours, confirm stock.</p>;

export type PartInfo = {
  name: string; bought: boolean; material: string; size: readonly number[];
  color?: PaletteKey; // printed parts: the colour now shown
  price?: string | null; // one piece, when known
  qty?: number; lineTotal?: string | null; // pieces of this part in the kit, and their line total
  enquire?: { href: string; title: string } | null; // bought parts with a page of their own
};

/** The selected-part state of the panel. */
export function PartPanel({ part, onBack, onColor, onAllColors, onAddOnly }: { part: PartInfo; onBack: () => void; onColor: (k: PaletteKey) => void; onAllColors: (k: PaletteKey) => void; onAddOnly?: () => void }) {
  return (
    <div className="space-y-3">
      <button type="button" onClick={onBack} className="inline-flex min-h-9 items-center gap-1 rounded-lg text-sm font-medium text-indigo-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:text-indigo-300"><span aria-hidden>‹</span> Whole kit</button>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{part.name}</h2>
        <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${part.bought ? 'border-dashed border-gray-400 text-gray-700 dark:text-gray-300' : 'border-indigo-300 bg-indigo-50 text-indigo-900 dark:border-indigo-700 dark:bg-indigo-950 dark:text-indigo-100'}`}>{part.bought ? 'Bought' : 'Printed'}</span>
      </div>
      {part.bought ? (
        <>
          <p className="text-sm text-gray-700 dark:text-gray-300">Bought separately, not printed. Drawn as a placeholder at a typical size ({part.size.map((n) => Math.round(n)).join(' × ')} mm); check it against your parts.</p>
          {part.enquire ? <Link href={part.enquire.href} className={`${pill} w-full`}>Enquire: {part.enquire.title}</Link> : <p className={small}>Enquire from the bought-parts list below.</p>}
        </>
      ) : (
        <>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Colour</p>
            <Swatches label={`Colour of ${part.name}`} value={part.color} onPick={onColor} />
            <button type="button" disabled={!part.color} onClick={() => part.color && onAllColors(part.color)} className={`${pill} w-full`}>Apply to all printed parts</button>
            <ColorCaption />
          </div>
          <dl className="divide-y divide-gray-200 border-y border-gray-200 text-sm dark:divide-gray-700 dark:border-gray-700">
            <div className="flex justify-between gap-3 py-1.5"><dt className="text-gray-500 dark:text-gray-400">Material</dt><dd className="font-mono text-gray-900 dark:text-gray-100">{part.material}</dd></div>
            {part.price && <div className="flex justify-between gap-3 py-1.5"><dt className="text-gray-500 dark:text-gray-400">Each</dt><dd className="font-mono text-gray-900 dark:text-gray-100">{part.price}</dd></div>}
          </dl>
          {onAddOnly && <button type="button" onClick={onAddOnly} className={`${pill} w-full`}>{part.qty && part.qty > 1 ? <>Add these {part.qty} {/s$/i.test(part.name) ? part.name.toLowerCase() : `${part.name.toLowerCase()}s`}{part.lineTotal ? ` · ${part.lineTotal}` : ''}</> : 'Add this part only'}</button>}
        </>
      )}
    </div>
  );
}

/** Phone bottom sheet: peeks at ~40% height. Swipe up expands; swipe down collapses, then closes; the handle closes (back to the whole kit). */
export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const [tall, setTall] = useState(false);
  const y0 = useRef<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => { // focus moves in on open, back to the opener on close; Esc closes
    const opener = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('keydown', esc); opener?.isConnected && opener.focus(); };
  }, []);
  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-label="Customise" className={`fixed inset-x-0 bottom-16 z-40 outline-none flex flex-col rounded-t-2xl border-t border-gray-200 bg-white shadow-2xl motion-safe:transition-[height] dark:border-gray-700 dark:bg-gray-900 ${tall ? 'h-[calc(85vh-4rem)]' : 'h-[40vh]'}`}>
      <div className="flex shrink-0 touch-none items-center justify-between px-3"
        onTouchStart={(e) => { y0.current = e.touches[0].clientY; }}
        onTouchEnd={(e) => {
          if (y0.current == null) return;
          const dy = e.changedTouches[0].clientY - y0.current;
          y0.current = null;
          if (dy > 40) tall ? setTall(false) : onClose(); else if (dy < -40) setTall(true);
        }}>
        <span className="w-9" aria-hidden />
        <button type="button" onClick={onClose} aria-label="Close, back to whole kit" className="flex min-h-11 flex-1 items-center justify-center"><span className="h-1.5 w-12 rounded-full bg-gray-300 dark:bg-gray-600" /></button>
        <button type="button" onClick={() => setTall((t) => !t)} aria-label={tall ? 'Make the panel smaller' : 'Make the panel taller'} aria-expanded={tall} className="flex h-11 w-9 items-center justify-center text-gray-600 dark:text-gray-300"><span aria-hidden>{tall ? '⌄' : '⌃'}</span></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">{children}</div>
    </div>
  );
}
