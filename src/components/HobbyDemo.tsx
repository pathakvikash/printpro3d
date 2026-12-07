'use client';
// Demo tile. It starts by itself when it scrolls into view (after the page is idle) and is unmounted when it leaves, so only tiles on screen hold a WebGL
// context; at most CAP are live at once (a tile that finds them full waits as a still with a Play button, which takes a slot from the oldest). Pauses while
// the tab is hidden; with reduced motion it shows a still pose. A Pause button stays on every tile. Nothing 3D is in the first load: HobbyScene is a dynamic import.
import dynamic from 'next/dynamic';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import Icon from './Icon';
import type { DemoId } from '@/lib/dronesRobotics';
import { useReduceMotion } from './ShopParts';

const HobbyScene = dynamic(() => import('./HobbyScene'), { ssr: false, loading: () => <p className="p-4 text-sm text-gray-600 dark:text-gray-400">Loading demo…</p> });

const CAP = 4;
let order: string[] = []; // live tiles, oldest first
const seen = new Set<string>(); // tiles currently on screen
const subs = new Set<() => void>();
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const emit = () => { order = [...order]; subs.forEach((f) => f()); };
const release = (k: string) => { if (order.includes(k)) { order = order.filter((x) => x !== k); emit(); } };
/** Take a slot. The oldest off-screen tile goes first when full; if every live tile is on screen, only a tap (force) takes the oldest one's slot. */
function claim(k: string, force: boolean) {
  if (order.includes(k)) return;
  if (order.length >= CAP) {
    const out = order.find((x) => !seen.has(x)) ?? (force ? order[0] : undefined);
    if (!out) return;
    order = order.filter((x) => x !== out);
  }
  order = [...order, k];
  emit();
}

export default function HobbyDemo({ id, title, note }: { id: DemoId; title: string; note: string }) {
  const key = useId();
  const live = useSyncExternalStore(subscribe, () => order, () => order);
  const on = live.includes(key);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [ready, setReady] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const reduce = useReduceMotion();
  useEffect(() => { // wait for the page to be idle so the first paint and first load stay light
    const go = () => setReady(true);
    if (typeof requestIdleCallback === 'function') { const h = requestIdleCallback(go, { timeout: 2500 }); return () => cancelIdleCallback(h); }
    const h = setTimeout(go, 1200); return () => clearTimeout(h);
  }, []);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) seen.add(key); else seen.delete(key); setVisible(e.isIntersecting); }, { threshold: 0.25 });
    io.observe(el);
    const vis = () => setHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', vis);
    return () => { io.disconnect(); seen.delete(key); release(key); document.removeEventListener('visibilitychange', vis); };
  }, [key]);
  // on screen and idle: take a slot (again when one frees up); off screen: give it back, which unmounts the canvas
  useEffect(() => {
    if (visible && ready) claim(key, false);
    else if (!visible) release(key);
  }, [visible, ready, key, live]);
  const run = on && !paused && visible && !hidden && !reduce;
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
      <div ref={box} className="relative h-52 bg-[#ebe8e1] dark:bg-[#141a2b]">
        {on ? <HobbyScene id={id} run={run} /> : (
          <div className="flex h-full items-center justify-center text-indigo-500 dark:text-indigo-300"><Icon name="cube" className="h-12 w-12" /></div>
        )}
        {!(on && reduce) && <button type="button" onClick={() => { if (!on) { claim(key, true); setPaused(false); } else setPaused((p) => !p); }} aria-label={on && !paused ? `Pause ${title} demo` : `Play ${title} demo`}
          className="absolute bottom-2 right-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500">
          <Icon name="play" className="h-4 w-4" />{on && !paused ? 'Pause' : 'Play'}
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
