// SERVER ONLY. The content of one product page, derived from template / kit / item data, so every product (and every new one) gets the same layout.
// Rule: nothing invented. A number is computed or comes from our own constants; a statement is one the site already makes (see context/DECISIONS.md).
import { CATALOG } from './catalog.ts';
import { boughtText, kitById } from './kits.ts';
import { MATERIALS, BED_MM, FILL_FACTOR, type MaterialKey } from './quote.ts';
import { templateById } from './templateDefs.ts';
import type { Fact } from './productFacts.ts';
import { productSummary, shopProducts, type ProductSummary } from './productData.ts';

export type SpecGroup = { title: string; rows: [string, string][] };
export type PageData = {
  s: ProductSummary; tagline: string; strip: Fact[]; youGet: string[]; notIncluded: string[]; specs: SpecGroup[]; footnotes: string[];
  uses: string; safety: string[]; faq: [string, string][]; related: ProductSummary[];
};

const LAYER = '0.2 mm';
const FOOT = [
  `Layer height ${LAYER} is the assumed default in our quotes; we confirm the settings when we review your order.`,
  `About 20% infill plus walls is assumed (the quote uses an effective solid fraction of ${FILL_FACTOR}).`,
  'Weight is an estimate from the part volume, material density and that fill; a printed part can differ.',
];

const STEPS_FAQ: [string, string][] = [
  ['Is the price final?', 'The price shown is an estimate from the part geometry. We review every order and confirm the total before you pay.'],
  ['When do I pay?', 'After we confirm the order. You get a payment link then; nothing is charged at checkout.'],
  ['Where do you deliver?', 'Within India only, for now.'],
  ['How long will it take?', 'We confirm timing when we review your order. We do not promise a date before that.'],
];

const safetyFor = (cat: string): string[] => [
  'Printed plastic parts are not load-rated or certified for safety-critical use.',
  'Print one test piece and check the fit against your parts before ordering more.',
  ...(cat === 'drone-rc' ? ['Never fly near people on an untested frame. Props and batteries are your responsibility.'] : []),
  ...(cat === 'robotics' ? ['Keep fingers clear of moving joints and check pinch points before powering up.'] : []),
];

export function productPageData(id: string): PageData | null {
  const s = productSummary(id);
  if (!s) return null;
  const k = kitById(id), t = templateById(id), item = CATALOG.find((c) => c.id === id);
  const mat = (m: string) => (Object.hasOwn(MATERIALS, m) ? `${m} (${MATERIALS[m as MaterialKey].density} g/cm³)` : m);
  const printGroup: SpecGroup = { title: 'Print settings', rows: [['Layer height', `${LAYER} (assumed) ¹`], ['Infill', 'about 20% plus walls (assumed) ²'], ['Largest printable part', `${BED_MM.x} × ${BED_MM.y} × ${BED_MM.z} mm`]] };
  let tagline = '', youGet: string[] = [], notIncluded: string[] = [], specs: SpecGroup[] = [], faq = [...STEPS_FAQ];
  const fact = (l: string) => s.facts.find((f) => f.label === l)?.value;

  if (t) {
    tagline = `${t.material} part, sized to you`;
    youGet = [`1 printed ${t.name.toLowerCase()} per quantity, in ${t.material} (suggested colour: ${t.colour})`, 'Made to the settings you choose above', 'A blueprint drawing on the page'];
    notIncluded = ['Electronics, motors, boards, screws and tools', 'Anything not named in What you get'];
    specs = [
      { title: 'Dimensions', rows: [[ 'Size at default settings', fact('Size at default settings') ?? 'quoted after review' ], ...t.fields.filter((f) => f.type === 'range').map((f): [string, string] => [f.label, `${f.min} to ${f.max} ${f.unit}`])] },
      { title: 'Material', rows: [['Material', mat(t.material)], ['Suggested colour', t.colour], ['Estimated weight', `${fact('Estimated weight') ?? 'quoted after review'} ³`]] },
      { ...printGroup, rows: [...printGroup.rows, ['Printed pieces', fact('Printed pieces') ?? '1']] },
      { title: 'Compatibility', rows: t.fields.filter((f) => f.type !== 'range').length ? t.fields.filter((f) => f.type !== 'range').map((f): [string, string] => [f.label, f.type === 'select' ? f.options.map((o) => o.label).join(', ') : 'on or off']) : [['Fit', 'Set the sizes to your parts in Configure; we do not assume your hardware.']] },
    ];
    faq = [['Can I change the size?', 'Yes. Move the sliders in Configure: the 3D preview, the drawing and the price follow.'], ...faq, ['Which material should I pick?', `We suggest ${t.material} for this part; the materials table on the home page compares them.`]];
  } else if (k) {
    tagline = `${s.pieces} printed parts, ready to assemble`;
    youGet = k.items.map((i) => `${i.qty} × ${i.label ?? templateById(i.templateId)?.name ?? CATALOG.find((c) => c.id === i.templateId)?.name ?? i.templateId}`);
    notIncluded = [...k.boughtParts.slice(0, 8).map(boughtText), ...(k.boughtParts.length > 8 ? [`and ${k.boughtParts.length - 8} more items listed in Configure`] : []), 'Screws, tools and any electronics not named above'];
    specs = [
      { title: 'Dimensions', rows: [['Largest part', fact('Largest part') ?? 'quoted after review'], ['Printed parts', `${s.pieces} in ${k.items.length} kinds`]] },
      { title: 'Material', rows: [['Material', s.materials.length ? [...new Set(s.materials)].join(', ') : 'see parts'], ['Estimated weight', fact('Estimated weight') ? `${fact('Estimated weight')} ³` : 'quoted after review']] },
      printGroup,
      { title: 'Compatibility', rows: [['Bought separately', `${k.boughtParts.length} items (motors, boards, hardware)`], ['Fit', 'Check your parts against the sizes listed in Configure before you order.']] },
    ];
    faq = [['Are the electronics included?', 'No. The kit is the printed parts. The bought-separately list names what else you need.'], ...faq];
  } else if (item) {
    tagline = `Ready-made ${item.material} part`;
    youGet = [`1 printed ${item.name.toLowerCase()} per quantity, in ${item.material}`];
    notIncluded = ['Anything not named in What you get'];
    specs = [{ title: 'Dimensions', rows: [['Size', fact('Size') ?? 'quoted after review']] }, { title: 'Material', rows: [['Material', mat(item.material)]] }, printGroup, { title: 'Compatibility', rows: [['Fit', 'Fixed design: check the size above against your use.']] }];
  }

  const all = shopProducts();
  const pool = [...all.kits, ...all.templates, ...all.items].filter((p) => p.id !== id);
  const related = [...pool.filter((p) => p.categoryId === s.categoryId && p.group === s.group), ...pool.filter((p) => p.categoryId === s.categoryId && p.group !== s.group)].slice(0, 3);
  const strip = [...s.facts];
  return { s, tagline, strip, youGet, notIncluded, specs, footnotes: FOOT, uses: s.blurb, safety: safetyFor(s.categoryId), faq: faq.slice(0, 6), related };
}
