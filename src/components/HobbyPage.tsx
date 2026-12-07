'use client';
// Body of /drones and /robotics: kits, printable templates, bought parts and the design-it-yourself CTAs.
// Light on purpose: cards are the /shop light cards (metadata only); 3D loads after the page shows, as on /shop.
import Link from 'next/link';
import { useCallback, useState } from 'react';
import { TEMPLATES } from '@/lib/templateDefs';
import { HOBBY_DEMOS, HOBBY_PAGES, ROBOT_LEVELS, SIMULATE_HOVER_HREF, type HobbyTopic } from '@/lib/dronesRobotics';
import HobbyDemo from './HobbyDemo';
import CompleteBuilds from './CompleteBuilds';
import MotorShelf from './MotorShelf';
import Icon from './Icon';
import { TemplateCardLight } from './ShopCards';
import { useReduceMotion } from './ShopParts';
import { OPEN_AI_CHAT } from './AiChatLauncher';

const MAX_CANVASES = 6;
const btn = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';
const primary = `${btn} bg-indigo-600 text-white hover:bg-indigo-500`;
const secondary = `${btn} border border-gray-300 bg-white text-gray-800 hover:border-indigo-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100`;

const COPY: Record<HobbyTopic, { builds: string; templates: string; design: string; honest: string }> = {
  drones: {
    builds: 'Drone kits',
    templates: 'Drone parts you can size yourself',
    design: 'Frames, camera mounts and motor mounts rebuild to your measurements. Pick the motor, battery and props in the builder, then Simulate hover for an indicative flight estimate.',
    honest: 'The flight estimate is indicative: it comes from a simple model, not a flight test. Print one test part and check the fit before you rely on it, and never fly near people on an untested frame.',
  },
  robotics: {
    builds: 'Robots and RC cars',
    templates: 'Wheels, mounts and gear-box parts',
    design: 'Wheels, motor mounts, chassis plates and brackets rebuild to your measurements. Or describe the robot to the AI and refine the blueprint.',
    honest: 'Fit depends on the exact motor, servo and board you buy, so check the sizes against the part page and print one test piece first. Printed gears and wheels wear faster than metal ones.',
  },
};

export default function HobbyPage({ topic }: { topic: HobbyTopic }) {
  const { kits, templates, partCategories } = HOBBY_PAGES[topic];
  const copy = COPY[topic];
  const reduceMotion = useReduceMotion();
  const [visible, setVisibleSet] = useState<string[]>([]);
  const setVisible = useCallback((id: string, v: boolean) => {
    setVisibleSet((cur) => (v ? (cur.includes(id) ? cur : [...cur, id]) : cur.filter((x) => x !== id)));
  }, []);
  const live = new Set(visible.slice(0, MAX_CANVASES));
  const tpls = templates.flatMap((id) => TEMPLATES.filter((t) => t.id === id));
  const openAi = (e: React.MouseEvent) => { e.preventDefault(); window.dispatchEvent(new Event(OPEN_AI_CHAT)); };

  return (
    <div className="space-y-10">
      <p className="rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-300">
        Made to order in India. You can get the printed part, the 3D file, or both. {copy.honest}
      </p>

      {topic === 'robotics' ? ROBOT_LEVELS.map((l, i) => (
        <div key={l.title}>
          <CompleteBuilds ids={l.kits} heading={`${l.title} robots`} id={`robot-level-${i}-h`} />
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{l.blurb}</p>
        </div>
      )) : <CompleteBuilds ids={kits} heading={copy.builds} id={`${topic}-builds-h`} />}

      <section aria-labelledby={`${topic}-demo-h`}>
        <h2 id={`${topic}-demo-h`} className="text-2xl font-bold text-gray-900 dark:text-white sm:text-3xl">{topic === 'drones' ? 'Watch it fly' : 'Watch it move'}</h2>
        <p className="mt-2 max-w-3xl text-gray-600 dark:text-gray-400">Tap Play demo to see a simple animated model. It loads only when you tap, pauses when off-screen, and shows a still pose if your device asks for reduced motion.</p>
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {HOBBY_DEMOS[topic].map(([id, title, note]) => <HobbyDemo key={id} id={id} title={title} note={note} />)}
        </ul>
      </section>

      <section aria-labelledby={`${topic}-tpl-h`}>
        <h2 id={`${topic}-tpl-h`} className="text-2xl font-bold text-gray-900 dark:text-white sm:text-3xl">{copy.templates}</h2>
        <p className="mt-2 max-w-3xl text-gray-600 dark:text-gray-400">{copy.design}</p>
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tpls.map((t) => <TemplateCardLight key={t.id} t={t} live={live.has(t.id)} reduceMotion={reduceMotion} setVisible={setVisible} />)}
        </ul>
      </section>

      <MotorShelf categories={partCategories} />

      <section aria-labelledby={`${topic}-cta-h`} className="rounded-2xl border border-indigo-200 bg-indigo-50 p-5 dark:border-indigo-900 dark:bg-indigo-950/40">
        <h2 id={`${topic}-cta-h`} className="text-xl font-semibold text-gray-900 dark:text-white">Design your own</h2>
        <p className="mt-1 max-w-3xl text-sm text-gray-700 dark:text-gray-300">Start from a template in the builder, or tell the AI what you want. Either way you approve the blueprint before anything is printed.</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link href="/playground?mode=build" className={primary}><Icon name="wrench" />Open the builder</Link>
          <Link href="/ai" onClick={openAi} className={secondary}><Icon name="spark" />Design with AI chat</Link>
          {topic === 'drones' && <Link href={SIMULATE_HOVER_HREF} className={secondary}><Icon name="play" />Simulate hover</Link>}
          <Link href="/request" className={secondary}>Describe your idea</Link>
        </div>
        {topic === 'drones' && <p className="mt-3 text-xs text-gray-600 dark:text-gray-400">Simulate hover opens the builder with the 4-motor plate example and gives an indicative estimate. It does not cover the other layouts above.</p>}
      </section>
    </div>
  );
}
