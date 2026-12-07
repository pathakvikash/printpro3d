// SERVER ONLY. One place that turns template / kit / fixed-item data into what a card or a product page shows: from price and key numbers.
// Prices come from the same quote() the cart and /api/orders use, over the mesh the build step already made (public/models/built, see
// scripts/precompute-meshes.ts). It never runs the CSG while rendering (routeBundles.test.ts: prerender must not); a part whose mesh file is
// missing simply has no price and the page says "Quote on request". Nothing here is typed in by hand.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { CATALOG, shopCat, shopCatLabel, shopVisible, type Item } from './catalog.ts';
import { KITS, kitById, kitPartCount, type Kit } from './kits.ts';
import { kitPartByKey, isKitKey } from './kits/adapt.ts';
import { decodeMesh, kitKey, shapesKey } from './meshCache.ts';
import { exampleById } from './examples.ts';
import { kitFacts, partPrice, specLine, templateFacts, type Fact } from './productFacts.ts';
import { fitsBed, meshStats, quote, type MeshStats } from './quote.ts';
import { TEMPLATES, defaultCfg, normalizeCfg, templateById, type TemplateDef } from './templateDefs.ts';
import { buildTemplate } from './templates.ts';

export type ProductKind = 'kit' | 'template' | 'item';
export type ProductGroup = 'Kits' | 'Configurable parts' | 'Ready-made parts';
export type ProductSummary = {
  id: string; kind: ProductKind; group: ProductGroup; name: string; blurb: string; categoryId: string; categoryLabel: string;
  facts: Fact[]; specLine: string; fromPrice: number | null; href: string; pieces: number; materials: string[]; bought: number;
};

const BUILT = path.join(process.cwd(), 'public', 'models', 'built');
const statsCache = new Map<string, MeshStats | null>();
/** Mesh stats of a build-step mesh file, or null when the file is missing or not a closed mesh. */
export function builtStats(key: string): MeshStats | null {
  if (statsCache.has(key)) return statsCache.get(key)!;
  let s: MeshStats | null = null;
  const file = path.join(BUILT, `${key}.bin`);
  try {
    if (existsSync(file)) {
      const b = readFileSync(file);
      const m = decodeMesh(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
      s = m ? meshStats(m) : null;
    }
  } catch { s = null; }
  statsCache.set(key, s);
  return s;
}

const templateStats = (t: TemplateDef, cfg = defaultCfg(t)) => builtStats(shapesKey(buildTemplate(t, normalizeCfg(t, cfg)).shapes, true));
const money = (n: number) => Math.round(n);

function templateSummary(t: TemplateDef): ProductSummary {
  const cfg = normalizeCfg(t, defaultCfg(t));
  const stats = templateStats(t, cfg);
  const price = stats ? partPrice(stats, t.material) : null; // the cart charges the template's own material, never a cheaper one
  const pieces = buildTemplate(t, cfg).parts;
  const facts = templateFacts({ pieces, stats, material: t.material });
  const cat = shopCat(t.id) ?? '';
  return { id: t.id, kind: 'template', group: 'Configurable parts', name: t.name, blurb: t.blurb, categoryId: cat, categoryLabel: shopCatLabel(cat), facts, specLine: specLine(facts), fromPrice: price != null ? money(price) : null, href: `/shop/${t.id}`, pieces, materials: [t.material], bought: 0 };
}

type Line = { total: number; grams: number; stats: MeshStats | null; material: string; qty: number } | null;
// one kit item as the cart prices it: a kit part or template line is quote(mesh, material, qty).total; a fixed item is its catalogue price x qty
function kitLine(i: Kit['items'][number]): Line {
  const cfg = i.config;
  if (isKitKey(i.templateId)) {
    const hit = kitPartByKey(i.templateId);
    const stats = hit ? builtStats(kitKey(i.templateId, cfg)) : null;
    if (!hit || !stats || !fitsBed(stats.sizeMm)) return null;
    const q = quote(stats, hit.part.material, i.qty);
    return { total: q.total, grams: quote(stats, hit.part.material, 1).grams * i.qty, stats, material: hit.part.material, qty: i.qty };
  }
  const t = templateById(i.templateId);
  if (t) {
    const stats = templateStats(t, cfg);
    if (!stats || !fitsBed(stats.sizeMm)) return null;
    const q = quote(stats, t.material, i.qty);
    return { total: q.total, grams: quote(stats, t.material, 1).grams * i.qty, stats, material: t.material, qty: i.qty };
  }
  const fixed = CATALOG.find((c) => c.id === i.templateId);
  return fixed ? { total: fixed.price * i.qty, grams: 0, stats: null, material: fixed.material, qty: i.qty } : null;
}

function kitSummary(k: Kit): ProductSummary {
  const lines = k.items.map(kitLine);
  const all = lines.every((l) => l !== null);
  const total = all ? (lines as NonNullable<Line>[]).reduce((n, l) => n + l.total, 0) : null;
  const sized = (lines.filter(Boolean) as NonNullable<Line>[]).filter((l) => l.stats);
  const largest = all && sized.length ? sized.map((l) => l.stats!.sizeMm).reduce((a, b) => (b.x * b.y * b.z > a.x * a.y * a.z ? b : a)) : null;
  const materials = (lines.filter(Boolean) as NonNullable<Line>[]).map((l) => l.material);
  const grams = all && sized.length === lines.length ? (lines as NonNullable<Line>[]).reduce((n, l) => n + l.grams, 0) : null;
  const facts = kitFacts({ pieces: kitPartCount(k), kinds: k.items.length, materials, largest, grams, bought: k.boughtParts.length });
  // a kit of several products starts at the cheapest of them
  const variants = (k.variants ?? []).map((v) => kitSummary({ ...v, variants: undefined }).fromPrice).filter((p): p is number => p !== null);
  const from = [total, ...variants].filter((p): p is number => p !== null);
  return { id: k.id, kind: 'kit', group: 'Kits', name: k.title, blurb: k.blurb, categoryId: k.category, categoryLabel: shopCatLabel(k.category), facts, specLine: specLine(facts), fromPrice: from.length ? money(Math.min(...from)) : null, href: `/shop/${k.id}`, pieces: kitPartCount(k), materials, bought: k.boughtParts.length };
}

function itemSummary(c: Item): ProductSummary {
  const ex = exampleById(c.exampleId);
  const stats = ex ? builtStats(shapesKey(ex.shapes, false)) : null;
  const facts: Fact[] = [{ label: 'Material', value: c.material }];
  if (stats) facts.unshift({ label: 'Size', value: `${Math.round(stats.sizeMm.x)} × ${Math.round(stats.sizeMm.y)} × ${Math.round(stats.sizeMm.z)} mm` });
  const cat = shopCat(c.id) ?? '';
  return { id: c.id, kind: 'item', group: 'Ready-made parts', name: c.name, blurb: c.description, categoryId: cat, categoryLabel: shopCatLabel(cat), facts, specLine: specLine(facts), fromPrice: c.price, href: `/shop/${c.id}`, pieces: 1, materials: [c.material], bought: 0 };
}

const cache = new Map<string, ProductSummary | null>();
export function productSummary(id: string): ProductSummary | null {
  if (cache.has(id)) return cache.get(id)!;
  const k = kitById(id), t = templateById(id), c = CATALOG.find((x) => x.id === id);
  const s = k ? kitSummary(k) : t ? templateSummary(t) : c ? itemSummary(c) : null;
  cache.set(id, s);
  return s;
}
export const summaries = (ids: readonly string[]) => ids.flatMap((id) => productSummary(id) ?? []);

/** Everything the shop sells that has a page, shop order, grouped. New templates and kits appear here with no edit. */
export function shopProducts() {
  return {
    kits: summaries(shopVisible(KITS).map((k) => k.id)),
    templates: summaries(shopVisible(TEMPLATES).map((t) => t.id)),
    items: summaries(shopVisible(CATALOG).map((c) => c.id)),
  };
}

/** Build-step mesh keys of a product's printed parts (distinct), for the poster script. */
export function meshKeys(id: string): string[] {
  const k = kitById(id), t = templateById(id), c = CATALOG.find((x) => x.id === id);
  const keys: string[] = [];
  if (t) keys.push(shapesKey(buildTemplate(t, normalizeCfg(t, defaultCfg(t))).shapes, true));
  else if (c) { const ex = exampleById(c.exampleId); if (ex) keys.push(shapesKey(ex.shapes, false)); }
  else if (k) {
    for (const i of k.items) {
      const tt = templateById(i.templateId);
      if (isKitKey(i.templateId)) keys.push(kitKey(i.templateId, i.config));
      else if (tt) keys.push(shapesKey(buildTemplate(tt, normalizeCfg(tt, i.config)).shapes, true));
    }
  }
  return [...new Set(keys)];
}
export const productIds = () => [...shopVisible(KITS), ...shopVisible(TEMPLATES), ...shopVisible(CATALOG)].map((x) => x.id);
