// ONE product-page layout for every template, kit and ready-made item. Server component; all content comes from productPageData(id).
// Order: breadcrumb, sticky sub-nav, hero (name, tagline, from price, CTA), key-number strip, what you get / not included,
// configure (the existing configurator), grouped specs, uses, safety, order steps and guarantees, FAQ, related.
import Link from 'next/link';
import Icon, { type IconName } from '../Icon';
import ProductDetail from '../ProductDetail';
import { productPageData } from '@/lib/productPage';
import { ProductGrid, Poster, PriceFrom } from './ProductCard';
import { SAMPLE_PRINT, samplesAllowed } from '@/lib/sampleBusiness';
import { Eyebrow, IconTile, SampleBadge, SectionHead, StatStrip, btnPrimary, btnSecondary, focusRing } from '../ui/kit';
import { kitById } from '@/lib/kits';

const NAV = [['overview', 'Overview'], ['specs', 'Specs'], ['in-the-box', 'In the box'], ['faq', 'FAQ'], ['configure', 'Quote']] as const;
const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'cube', title: 'Configure and request a quote', text: 'Pick the settings and quantity. The price updates live.' },
  { icon: 'userCheck', title: 'We review your order', text: 'A person checks the part and the price before anything is printed.' },
  { icon: 'link', title: 'Pay after we confirm', text: 'You get a payment link once the order is confirmed.' },
  { icon: 'truck', title: 'We print and ship', text: 'Delivered within India.' },
];
const GUARANTEES: [IconName, string][] = [['userCheck', 'Every order is reviewed before it is printed'], ['link', 'You pay only after we confirm'], ['pin', 'India only, for now']];

const sec = 'scroll-mt-32 space-y-5 border-t border-gray-200 pt-10 dark:border-gray-800';

export default function ProductPage({ id }: { id: string }) {
  const d = productPageData(id);
  if (!d) return null;
  const { s } = d;
  const photo = kitById(id)?.finished?.photos?.[0];
  return (
    <div className="pb-16">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-gray-600 dark:text-gray-400">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link href="/shop" className={`hover:text-indigo-600 dark:hover:text-indigo-300 ${focusRing}`}>Shop</Link></li>
          <li aria-hidden>/</li>
          <li><Link href={s.categoryId === 'drone-rc' ? '/drones' : s.categoryId === 'robotics' ? '/robotics' : '/shop'} className={`hover:text-indigo-600 dark:hover:text-indigo-300 ${focusRing}`}>{s.categoryLabel}</Link></li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-gray-900 dark:text-gray-100">{s.name}</li>
        </ol>
      </nav>

      <div className="sticky top-16 z-30 -mx-4 mb-8 border-b border-gray-200 bg-white/90 px-4 backdrop-blur dark:border-gray-800 dark:bg-gray-950/90 sm:-mx-6 sm:px-6">
        <nav aria-label="On this page" className="flex gap-1 overflow-x-auto py-2">
          {NAV.map(([a, l]) => <a key={a} href={`#${a}`} className={`whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-gray-600 hover:text-indigo-600 dark:text-gray-300 dark:hover:text-indigo-300 ${focusRing}`}>{l}</a>)}
        </nav>
      </div>

      <section id="overview" aria-labelledby="pp-title" className="scroll-mt-32 grid items-center gap-8 lg:grid-cols-2">
        <div className="space-y-4">
          <Eyebrow>{s.categoryLabel} · {s.group === 'Kits' ? 'Kit' : s.group === 'Configurable parts' ? 'Configurable part' : 'Ready-made part'}</Eyebrow>
          <h1 id="pp-title" className="text-4xl font-semibold tracking-tight text-gray-900 dark:text-white sm:text-5xl">{s.name}</h1>
          <p className="text-lg text-gray-600 dark:text-gray-300">{d.tagline}</p>
          <PriceFrom price={s.fromPrice} size="lg" />
          <p className="text-xs text-gray-500 dark:text-gray-400">Starting price for one at the default settings, in the material listed below. Setup fee included. Exact total in Configure.</p>
          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <a href="#configure" className={btnPrimary}>Configure &amp; quote</a>
            <a href="#specs" className={btnSecondary}>See specs</a>
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo.src} alt={photo.alt} width={800} height={600} className="aspect-[4/3] w-full object-cover" />
          ) : <Poster id={id} alt={`${s.name}: printed parts, drawn from the print file`} />}
          <p className="border-t border-gray-200 px-4 py-2 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">{photo ? 'Photo of the source project.' : 'Printed parts as made, from the real print file. Turn it in 3D under Configure.'}</p>
        </div>
        {samplesAllowed() && (
          <div className="lg:col-start-2">
            <SampleBadge />
            <ul aria-label="Photos of printed parts (samples)" className="mt-2 grid grid-cols-3 gap-2">
              {[1, 2, 3].map((n) => <li key={n} className="flex aspect-square items-center justify-center rounded-lg bg-gray-200 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">{SAMPLE_PRINT.photoLabel}</li>)}
            </ul>
          </div>
        )}
      </section>

      <div className="mt-10"><StatStrip items={d.strip} label="Key numbers" /></div>

      <section id="in-the-box" aria-labelledby="box-h" className={`mt-12 ${sec}`}>
        <SectionHead id="box-h" eyebrow="In the box" icon="cube" title="What you get" />
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-950">
            <h3 className="font-semibold text-gray-900 dark:text-white">Included</h3>
            <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-300">{d.youGet.map((y) => <li key={y} className="flex gap-2"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />{y}</li>)}</ul>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-950">
            <h3 className="font-semibold text-gray-900 dark:text-white">Not included: electronics and hardware</h3>
            <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-300">{d.notIncluded.map((y) => <li key={y} className="flex gap-2"><span aria-hidden className="mt-0.5 w-4 shrink-0 text-center text-gray-500 dark:text-gray-400">–</span>{y}</li>)}</ul>
          </div>
        </div>
      </section>

      <section id="configure" aria-label="Configure and quote" className={`mt-12 ${sec}`}>
        <Eyebrow icon="gear">Configure &amp; quote</Eyebrow>
        <ProductDetail id={id} embedded />
      </section>

      <section id="specs" aria-labelledby="specs-h" className={`mt-12 ${sec}`}>
        <SectionHead id="specs-h" eyebrow="Specs" icon="ruler" title="Specifications" />
        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
          {d.specs.map((g) => (
            <table key={g.title} className="w-full border-b border-gray-200 text-left text-sm last:border-b-0 dark:border-gray-800">
              <caption className="bg-gray-50 px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:bg-gray-900 dark:text-gray-400">{g.title}</caption>
              <tbody className="divide-y divide-gray-100 bg-white dark:divide-gray-800 dark:bg-gray-950">
                {g.rows.map(([a, b]) => <tr key={a}><th scope="row" className="w-2/5 px-4 py-2.5 font-medium text-gray-600 dark:text-gray-400">{a}</th><td className="px-4 py-2.5 tabular-nums text-gray-900 dark:text-gray-100">{b}</td></tr>)}
              </tbody>
            </table>
          ))}
        </div>
        <ol className="space-y-1 text-xs text-gray-500 dark:text-gray-400">{d.footnotes.map((f, i) => <li key={f}>{['¹', '²', '³'][i]} {f}</li>)}</ol>
      </section>

      <section aria-labelledby="uses-h" className={`mt-12 ${sec}`}>
        <SectionHead id="uses-h" title="What it is for" lead={d.uses} />
        <h3 className="font-semibold text-gray-900 dark:text-white">Safety and caveats</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700 dark:text-gray-300">{d.safety.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <section aria-labelledby="steps-h" className={`mt-12 ${sec}`}>
        <SectionHead id="steps-h" eyebrow="How ordering works" icon="truck" title="From quote to your door" />
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((x, i) => (
            <li key={x.title} className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-950">
              <div className="flex items-center gap-3"><IconTile name={x.icon} /><span className="text-sm font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">0{i + 1}</span></div>
              <h3 className="mt-3 font-semibold text-gray-900 dark:text-white">{x.title}</h3>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{x.text}</p>
            </li>
          ))}
        </ol>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-gray-800 dark:text-gray-200">{GUARANTEES.map(([ic, g]) => <li key={g} className="flex items-center gap-2"><Icon name={ic} className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />{g}</li>)}</ul>
      </section>

      <section id="faq" aria-labelledby="faq-h" className={`mt-12 ${sec}`}>
        <SectionHead id="faq-h" eyebrow="FAQ" icon="bulb" title="Questions" />
        <div className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white dark:divide-gray-800 dark:border-gray-800 dark:bg-gray-950">
          {d.faq.map(([q, a]) => (
            <details key={q} className="group px-5 py-4">
              <summary className={`cursor-pointer list-none font-medium text-gray-900 dark:text-white ${focusRing}`}>{q}</summary>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {d.related.length > 0 && (
        <section aria-labelledby="rel-h" className={`mt-12 ${sec}`}>
          <SectionHead id="rel-h" title="Related products" />
          <ProductGrid items={d.related} />
        </section>
      )}
    </div>
  );
}
