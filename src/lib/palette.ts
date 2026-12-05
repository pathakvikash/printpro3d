// Filament colours a customer can pick for a printed part. Pure: no three, no React (ships to every page via cart.ts).
// "Typical colours, confirm stock": a request, never a promise, and it has no price effect.
export const PALETTE = [
  { key: 'orange', label: 'Orange', hex: '#F26B21' },
  { key: 'charcoal', label: 'Charcoal', hex: '#2B2D31' },
  { key: 'white', label: 'White', hex: '#F2F2EE' },
  { key: 'grey', label: 'Grey', hex: '#8A8F98' },
  { key: 'red', label: 'Red', hex: '#D32F2F' },
  { key: 'blue', label: 'Blue', hex: '#1E63D6' },
  { key: 'green', label: 'Green', hex: '#2E9E5B' },
  { key: 'yellow', label: 'Yellow', hex: '#F2C01E' },
] as const;
export type PaletteKey = (typeof PALETTE)[number]['key'];

export const isPaletteKey = (v: unknown): v is PaletteKey => typeof v === 'string' && PALETTE.some((p) => p.key === v);
export const paletteHex = (k: PaletteKey) => PALETTE.find((p) => p.key === k)!.hex;
export const paletteLabel = (k: PaletteKey) => PALETTE.find((p) => p.key === k)!.label;

// default look: the largest printed part and frame-like ones orange, the rest charcoal
const FRAMEISH = /frame|guard|duct|arm|chassis|body/i;
type Shaped = { id: string; label: string; size: readonly number[]; bought?: boolean; material: string };
const isBought = (p: Shaped) => !!p.bought || p.material === 'bought';
export const mainPartId = (parts: Shaped[]): string | undefined =>
  parts.filter((p) => !isBought(p)).reduce<Shaped | null>((m, p) => (!m || p.size[0] * p.size[1] > m.size[0] * m.size[1] ? p : m), null)?.id;
export const defaultColor = (p: Shaped, mainId: string | undefined): PaletteKey => (p.id === mainId || FRAMEISH.test(p.label) ? 'orange' : 'charcoal');

/** Untrusted `colors` of a cart line or order entry: { partId: paletteKey }. Without `ids`, any well-formed part id is kept (browser, light check).
 * With `ids` (the kit's part ids, server) an unknown id or colour throws. Returns undefined when empty. */
export function parseColors(raw: unknown, ids?: readonly string[]): Record<string, PaletteKey> | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'object' || Array.isArray(raw)) throw new Error('colors must be an object');
  const out: Record<string, PaletteKey> = {};
  const entries = Object.entries(raw);
  if (entries.length > 40) throw new Error('too many colors');
  for (const [id, v] of entries) {
    if (!/^[A-Za-z0-9-]{1,40}$/.test(id) || (ids && !ids.includes(id))) throw new Error(`unknown part "${id.slice(0, 40)}" in colors`);
    if (!isPaletteKey(v)) throw new Error('unknown colour');
    out[id] = v;
  }
  return entries.length ? out : undefined;
}

/** Stable text of a colour map (cart line keys, order merging). */
export const colorsKey = (c?: Record<string, string>) => JSON.stringify(Object.keys(c ?? {}).sort().map((k) => [k, c![k]]));
