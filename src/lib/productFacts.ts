// Pure facts about a product, computed from mesh stats and template/kit data. No three, no fs: safe anywhere and unit-tested.
// Rule: a number appears only if it is computed from our own data. No guessed weights, print times or lead times.
import { MATERIALS, fitsBed, quote, type MaterialKey, type MeshStats, type Size } from './quote.ts';

export type Fact = { label: string; value: string };

const r1 = (n: number) => String(Math.round(n * 10) / 10);
export const fmtSize = (s: Size) => `${r1(s.x)} × ${r1(s.y)} × ${r1(s.z)} mm`;
const fmtGrams = (g: number) => (g < 10 ? `${r1(g)} g` : `${Math.round(g)} g`);

/** The server's price for a part at qty 1 in the cheapest material, or null when it does not fit the bed. Same quote() as the cart and the order route. */
export function cheapestPrice(stats: MeshStats): { total: number; material: MaterialKey } | null {
  if (!fitsBed(stats.sizeMm)) return null;
  let best: { total: number; material: MaterialKey } | null = null;
  for (const m of Object.keys(MATERIALS) as MaterialKey[]) {
    const total = quote(stats, m, 1).total;
    if (!best || total < best.total) best = { total, material: m };
  }
  return best;
}

/** Key numbers for a configurable part at its default settings. Weight is the same estimate the quote uses (volume x density x fill factor). */
export function templateFacts(o: { pieces: number; stats: MeshStats | null; material: MaterialKey }): Fact[] {
  const out: Fact[] = [{ label: 'Printed pieces', value: `${o.pieces} ${o.pieces === 1 ? 'piece' : 'pieces'}` }];
  if (o.stats) out.push({ label: 'Size at default settings', value: fmtSize(o.stats.sizeMm) });
  out.push({ label: 'Material', value: o.material });
  if (o.stats) out.push({ label: 'Estimated weight', value: `about ${fmtGrams(quote(o.stats, o.material, 1).grams)}` });
  return out;
}

/** Key numbers for a kit: pieces and kinds from its item list; materials from its parts; the rest only when every part's mesh is known. */
export function kitFacts(o: { pieces: number; kinds: number; materials: string[]; largest: Size | null; grams: number | null; bought: number }): Fact[] {
  const out: Fact[] = [{ label: 'Printed parts', value: `${o.pieces} ${o.pieces === 1 ? 'part' : 'parts'}` }];
  if (o.largest) out.push({ label: 'Largest part', value: fmtSize(o.largest) });
  out.push({ label: 'Material', value: [...new Set(o.materials)].join(', ') || 'see parts' });
  if (o.grams != null) out.push({ label: 'Estimated weight', value: `about ${fmtGrams(o.grams)}` });
  return out;
}

/** One pipe-separated line for a card. */
export const specLine = (facts: Fact[], max = 3) => facts.slice(0, max).map((f) => f.value).join(' | ');

/** "from Rs 349" style text; null price gives the honest fallback. */
export const fromText = (price: number | null) => (price == null ? 'Quote on request' : `from ₹${price.toLocaleString('en-IN')}`);
