import Link from 'next/link';
import Icon, { type IconName } from '@/components/Icon';
import HeroPart from '@/components/HeroPart';
import HeroDrop from '@/components/HeroDrop';
import MaterialsTable from '@/components/product/MaterialsTable';
import { ProductGrid } from '@/components/product/ProductCard';
import { IconTile, SampleBadge, SectionHead, StatStrip, btnPrimary, btnSecondary } from '@/components/ui/kit';
import { SAMPLE_PRINT, samplesAllowed } from '@/lib/sampleBusiness';
import { HOBBY_PAGES } from '@/lib/dronesRobotics';
import { summaries } from '@/lib/productData';
import { BED_MM, MATERIALS } from '@/lib/quote';
import { ALLOWED_EXTS } from '@/lib/uploadRules';

// Static: prices are computed at build time from the print meshes (productData.ts). The old /?start=<step> links are redirects in next.config.ts.
const FEATURED = 4;
const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'upload', title: 'Upload or pick', text: 'Send an STL or OBJ file, or pick a kit or part from the shop.' },
  { icon: 'layers', title: 'Choose material and quantity', text: 'The price updates as you choose.' },
  { icon: 'clipboard', title: 'We review, you pay, we print', text: 'A person checks every order. You pay after we confirm, then we print and ship.' },
];
const FAQ: [string, string][] = [
  ['Where do you deliver?', 'Within India only, for now. We are based in Patna, Bihar.'],
  ['When do I pay?', 'After we confirm your order. You get a payment link then; nothing is charged at checkout.'],
  ['Is the instant price final?', 'It is an estimate from your file. We review every order and confirm the total before you pay. Some jobs are quoted by hand: files we cannot measure, large quantities and laser cutting.'],
  ['Which file types can I send?', `${ALLOWED_EXTS.map((e) => e.replace('.', '').toUpperCase()).join(', ')} files. Meshes should be closed (watertight) so the volume can be measured.`],
  ['Are electronics included in kits?', 'No. Kits are the printed parts. Each kit page lists what to buy separately.'],
  ['Can you make something that is not in the shop?', 'Yes. Describe it, share a photo, or use the builder; we review it and reply with the next steps.'],
];

export default function Home() {
  const drones = summaries(HOBBY_PAGES.drones.kits).slice(0, FEATURED);
  const robots = summaries(HOBBY_PAGES.robotics.kits).slice(0, FEATURED);
  const facts = [
    { icon: 'ruler' as const, label: 'Largest part in one piece (mm)', value: `${BED_MM.x} × ${BED_MM.y} × ${BED_MM.z}` },
    { icon: 'layers' as const, label: 'Materials', value: Object.keys(MATERIALS).join(' · ') },
    { icon: 'file' as const, label: 'File types', value: ALLOWED_EXTS.map((e) => e.replace('.', '').toUpperCase()).join(' · ') },
    { icon: 'truck' as const, label: 'Delivery', value: 'India only' },
  ];
  return (
    <>
      <section className="relative flex items-center overflow-hidden border-b border-gray-200 bg-gray-50 text-gray-900 dark:border-gray-800 dark:bg-gray-950 dark:text-white lg:min-h-[32rem]">
        <div aria-hidden className="pointer-events-none absolute inset-0 hidden dark:block" style={{ background: 'radial-gradient(60% 80% at 85% 20%, rgb(109 74 224 / 0.28), transparent 70%)' }} />
        <HeroPart />
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="max-w-xl">
            <h1 className="pp-rise text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Made-to-order 3D printing, delivered across India.</h1>
            <p className="mt-5 text-lg text-gray-700 dark:text-gray-300">Upload a 3D file and see the price for each material. We review your order, then print and ship it.</p>
            <div className="mt-8"><HeroDrop /></div>
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium text-gray-700 dark:text-gray-300">
              <span>India only</span><span aria-hidden>·</span><span>Pay after we confirm</span><span aria-hidden>·</span><span>Every order reviewed</span>
            </p>
            <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
              No file yet? <Link href="/shop" className="font-medium text-indigo-700 underline underline-offset-4 hover:no-underline dark:text-indigo-400">Browse the shop</Link> or{' '}
              <Link href="/request" className="font-medium text-indigo-700 underline underline-offset-4 hover:no-underline dark:text-indigo-400">describe your idea</Link>.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-20 px-4 py-14 sm:px-6 sm:py-20">
        <StatStrip items={facts} label="Key facts" />

        {[{ id: 'home-drones-h', icon: 'drone' as const, title: 'Drones', lead: 'Printed frames and kits for FPV, whoop, pocket and helicopter builds.', items: drones, href: '/drones' }, { id: 'home-robots-h', icon: 'robot' as const, title: 'Robots', lead: 'Desk pets, rovers, walkers and arms, printed to order.', items: robots, href: '/robotics' }].map((g) => (
          <section key={g.id} aria-labelledby={g.id} className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <SectionHead id={g.id} eyebrow="Featured" icon={g.icon} title={g.title} lead={g.lead} />
              <Link href={g.href} className={btnSecondary}>See all {g.title.toLowerCase()}</Link>
            </div>
            <ProductGrid items={g.items} />
          </section>
        ))}

        <section aria-labelledby="how-h" className="space-y-6">
          <SectionHead id="how-h" eyebrow="How it works" icon="clipboard" title="Three steps" />
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-950">
                <div className="flex items-center gap-3"><IconTile name={s.icon} /><span className="text-3xl font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">{i + 1}</span></div>
                <h3 className="mt-4 font-semibold text-gray-900 dark:text-white">{s.title}</h3>
                <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="mat-h" className="space-y-6">
          <SectionHead id="mat-h" eyebrow="Materials" icon="layers" title="Pick the plastic" lead={<>Words compare the four materials against each other. The price band is our rate per gram of printed weight. <Link href="/materials" className="font-medium text-indigo-600 underline underline-offset-4 dark:text-indigo-400">Full guide</Link></>} />
          <MaterialsTable id="mat-h" />
          <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-950">
            <h3 className="flex flex-wrap items-center gap-3 font-semibold text-gray-900 dark:text-white">Tolerances (typical FDM){samplesAllowed() && <SampleBadge />}</h3>
            {samplesAllowed() && <p className="mt-1 text-sm font-medium text-gray-800 dark:text-gray-200">Measured on our printers: {SAMPLE_PRINT.tolerance}. Layer height {SAMPLE_PRINT.layerHeight}.</p>}
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">FDM printing typically holds about ±0.2 mm on small parts and slightly more on large ones. This is the usual range for the process, not a measurement of our printers and not a guarantee. For a tight fit, print one test piece first.</p>
          </div>
        </section>

        <section aria-labelledby="faq-h" className="space-y-6">
          <SectionHead id="faq-h" eyebrow="FAQ" icon="bulb" title="Questions" />
          <div className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white dark:divide-gray-800 dark:border-gray-800 dark:bg-gray-950">
            {FAQ.map(([q, a]) => (
              <details key={q} className="px-5 py-4"><summary className="cursor-pointer list-none font-medium text-gray-900 dark:text-white">{q}</summary><p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{a}</p></details>
            ))}
          </div>
        </section>

        <section aria-labelledby="cta-h" className="rounded-2xl bg-gray-900 px-6 py-12 text-center dark:border dark:border-gray-800">
          <h2 id="cta-h" className="text-3xl font-semibold tracking-tight text-white">Ready when you are</h2>
          <p className="mx-auto mt-3 max-w-xl text-gray-300">Upload a file for a price in seconds. You pay only after we confirm.</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/quote" className={btnPrimary}><Icon name="upload" />Upload a file</Link>
            <Link href="/laser" className="text-sm font-medium text-gray-300 underline underline-offset-4 hover:text-white">Laser cutting</Link>
            <Link href="/shop#supplies" className="text-sm font-medium text-gray-300 underline underline-offset-4 hover:text-white">Printing materials</Link>
          </div>
        </section>
      </div>
    </>
  );
}
