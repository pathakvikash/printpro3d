// Body of /drones and /robotics (server component): intro, group chips, kit cards and compare table, configurable parts, electronics, demos.
// Cards are the shared ProductCard (static poster, spec line, server from price); a demo's 3D loads only when its tile scrolls into view.
import Link from 'next/link';
import { HOBBY_DEMOS, HOBBY_PAGES, ROBOT_LEVELS, SIMULATE_HOVER_HREF, type HobbyTopic } from '@/lib/dronesRobotics';
import type { ProductSummary } from '@/lib/productData';
import HobbyDemo from './HobbyDemo';
import MotorShelf from './MotorShelf';
import Icon from './Icon';
import KitCompare from './product/KitCompare';
import OpenAiLink from './product/OpenAiLink';
import { ProductGrid } from './product/ProductCard';
import { ChipLinks, DemoBadge, SectionHead, btnPrimary, btnSecondary } from './ui/kit';

const COPY: Record<HobbyTopic, { builds: string; templates: string; design: string; honest: string }> = {
  drones: {
    builds: 'Drone kits',
    templates: 'Drone parts you can size yourself',
    design: 'Frames, camera mounts and motor mounts rebuild to your measurements. Pick the motor, battery and props in the builder, then Simulate hover for an indicative flight estimate.',
    honest: 'The flight estimate is indicative: it comes from a simple model, not a flight test. Print one test part and check the fit before you rely on it, and never fly near people on an untested frame.',
  },
  robotics: {
    builds: 'Robots and RC cars',
    templates: 'Robot parts you can size yourself',
    design: 'Wheels, motor mounts, chassis plates and brackets rebuild to your measurements. Or describe the robot to the AI and refine the blueprint.',
    honest: 'Fit depends on the exact motor, servo and board you buy, so check the sizes against the part page and print one test piece first. Printed gears and wheels wear faster than metal ones.',
  },
};

export default function HobbyPage({ topic, kits, templates }: { topic: HobbyTopic; kits: ProductSummary[]; templates: ProductSummary[] }) {
  const copy = COPY[topic];
  const { partCategories } = HOBBY_PAGES[topic];
  const byId = new Map(kits.map((k) => [k.id, k]));
  const inLevels = new Set(topic === 'robotics' ? ROBOT_LEVELS.flatMap((l) => l.templates ?? []) : []);
  const tById = new Map(templates.map((t) => [t.id, t]));
  const chips = [
    { href: `#${topic}-demo`, label: 'Demos' },
    { href: `#${topic}-kits`, label: 'Kits', count: kits.length },
    { href: `#${topic}-tpl`, label: 'Configurable parts', count: templates.length },
    { href: '#parts-h', label: 'Electronics' },
  ];

  return (
    <div className="space-y-14">
      <div className="space-y-4">
        <p className="max-w-3xl text-gray-700 dark:text-gray-300">Made to order in India. You can get the printed part, the 3D file, or both. {copy.honest}</p>
        <ChipLinks items={chips} label="Jump to a group" />
      </div>

      <section id={`${topic}-demo`} aria-labelledby={`${topic}-demo-h`} className="scroll-mt-24 space-y-6">
        <SectionHead id={`${topic}-demo-h`} eyebrow="Demos" title={topic === 'drones' ? 'Watch it fly' : 'Watch it move'} lead="A simple animated model. It starts when it scrolls into view, stops when it leaves, pauses when the tab is hidden, and shows a still pose if your device asks for reduced motion. Pause any of them with its button." />
        <DemoBadge />
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {HOBBY_DEMOS[topic].map(([id, title, note]) => <HobbyDemo key={id} id={id} title={title} note={note} />)}
        </ul>
      </section>

      <section id={`${topic}-kits`} aria-labelledby={`${topic}-kits-h`} className="scroll-mt-24 space-y-6">
        <SectionHead id={`${topic}-kits-h`} eyebrow="Kits" title={copy.builds} lead="Every printed part, ready to assemble. Electronics are listed separately and not included." />
        {topic === 'robotics' ? ROBOT_LEVELS.map((l) => (
          <div key={l.title} className="space-y-3">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{l.title}</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">{l.blurb}</p>
            <ProductGrid items={[...l.kits.flatMap((id) => byId.get(id) ?? []), ...(l.templates ?? []).flatMap((id) => tById.get(id) ?? [])]} />
            {l.link && <p className="text-sm"><Link href={l.link.href} className="font-medium text-indigo-600 underline dark:text-indigo-400">{l.link.label}</Link></p>}
          </div>
        )) : <ProductGrid items={kits} />}
        <div className="space-y-3">
          <h3 id={`${topic}-compare-h`} className="text-lg font-semibold text-gray-900 dark:text-white">Compare kits</h3>
          <KitCompare kits={kits} id={`${topic}-compare-h`} />
        </div>
      </section>

      <section id={`${topic}-tpl`} aria-labelledby={`${topic}-tpl-h`} className="scroll-mt-24 space-y-6">
        <SectionHead id={`${topic}-tpl-h`} eyebrow="Configurable parts" title={copy.templates} lead={copy.design} />
        <ProductGrid items={templates.filter((t) => !inLevels.has(t.id))} />
      </section>

      <MotorShelf categories={partCategories} />

      <section aria-labelledby={`${topic}-cta-h`} className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-950">
        <h2 id={`${topic}-cta-h`} className="text-xl font-semibold text-gray-900 dark:text-white">Design your own</h2>
        <p className="mt-1 max-w-3xl text-sm text-gray-600 dark:text-gray-400">Start from a template in the builder, or tell the AI what you want. Either way you approve the blueprint before anything is printed.</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link href="/playground?mode=build" className={btnPrimary}><Icon name="wrench" />Open the builder</Link>
          <OpenAiLink />
          {topic === 'drones' && <Link href={SIMULATE_HOVER_HREF} className={btnSecondary}><Icon name="play" />Simulate hover</Link>}
          <Link href="/request" className={btnSecondary}>Describe your idea</Link>
        </div>
        {topic === 'drones' && <p className="mt-3 text-xs text-gray-600 dark:text-gray-400">Simulate hover opens the builder with the 4-motor plate example and gives an indicative estimate. It does not cover the other layouts above.</p>}
      </section>
    </div>
  );
}
