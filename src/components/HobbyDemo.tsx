'use client';
// "Play demo" tile. Nothing 3D is loaded until the tap. Pauses off-screen and while the tab is hidden; with reduced motion it shows a still pose.
import dynamic from 'next/dynamic';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import Icon from './Icon';
import type { DemoId } from '@/lib/dronesRobotics';
import { useReduceMotion } from './ShopParts';

const HobbyScene = dynamic(() => import('./HobbyScene'), { ssr: false, loading: () => <p className="p-4 text-sm text-gray-600 dark:text-gray-400">Loading demo…</p> });

// One live WebGL context per page: playing a demo unmounts the one that was playing (its canvas and GPU memory go with it).
let live = '';
const subs = new Set<() => void>();
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const playOnly = (k: string) => { live = k; subs.forEach((f) => f()); };

export default function HobbyDemo({ id, title, note }: { id: DemoId; title: string; note: string }) {
  const key = useId();
  const on = useSyncExternalStore(subscribe, () => live === key, () => false);
  const setOn = () => { playOnly(key); setPaused(false); };
  useEffect(() => () => { if (live === key) playOnly(''); }, [key]); // leaving the page frees the slot (useId can repeat on return)
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [hidden, setHidden] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const reduce = useReduceMotion();
  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    const vis = () => setHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', vis);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis); };
  }, []);
  const run = on && !paused && visible && !hidden && !reduce;
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
      <div ref={box} className="relative h-52 bg-[#ebe8e1] dark:bg-[#141a2b]">
        {on ? <HobbyScene id={id} run={run} /> : (
          <div className="flex h-full items-center justify-center text-indigo-500 dark:text-indigo-300"><Icon name="cube" className="h-12 w-12" /></div>
        )}
        {!(on && reduce) && <button type="button" onClick={() => (on ? setPaused((p) => !p) : setOn())} aria-label={on && !paused ? `Pause ${title} demo` : `Play ${title} demo`}
          className="absolute bottom-2 right-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500">
          <Icon name="play" className="h-4 w-4" />{on && !paused ? 'Pause' : 'Play demo'}
        </button>}
      </div>
      <div className="p-4">
        <h3 className="font-semibold text-gray-900 dark:text-gray-100">{title}</h3>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{note}</p>
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Animation only, not a physics result.{reduce && on ? ' Reduced motion is on: showing a still pose.' : ''}</p>
      </div>
    </li>
  );
}
