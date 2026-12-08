'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useReduceMotion } from './ShopParts';

// The same FPV quad as the /drones demo. three.js loads only on wide screens, after the page is idle.
const HobbyScene = dynamic(() => import('./HobbyScene'), { ssr: false, loading: () => null });

export default function HeroPart() {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(false);
  const [visible, setVisible] = useState(true);
  const [hidden, setHidden] = useState(false);
  const reduce = useReduceMotion();

  useEffect(() => {
    if (!window.matchMedia('(min-width: 1024px)').matches) return; // phones: the still below, no canvas
    const start = () => setReady(true);
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(start, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(start, 1500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => setShown(true), 900); // the scene fades in over the still
    return () => clearTimeout(t);
  }, [ready]);

  useEffect(() => { // pause off-screen and in a hidden tab
    const el = box.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    const vis = () => setHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', vis);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis); };
  }, []);

  return (
    <>
      <div ref={box} aria-hidden className="pointer-events-none absolute inset-0 opacity-60 lg:opacity-100">
        {/* static fallback: always there, so the right half is never blank (phones, no WebGL, before idle) */}
        <svg viewBox="0 0 200 200" className={`absolute right-[8%] top-1/2 hidden h-[26rem] w-[26rem] -translate-y-1/2 text-indigo-600/40 dark:text-indigo-300/40 lg:block ${shown ? 'opacity-0' : ''} transition-opacity duration-700`} fill="none" stroke="currentColor" strokeWidth="1">
          <path d="M0 100h200M100 0v200" strokeDasharray="6 3 1 3" strokeWidth=".5" />
          <rect x="35" y="35" width="130" height="130" rx="10" strokeWidth="2" />
          <circle cx="100" cy="100" r="22" strokeWidth="2" />
          {[[50, 50], [150, 50], [50, 150], [150, 150]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="6" strokeWidth="2" />)}
        </svg>
        {ready && (
          <div className={`absolute inset-y-0 right-0 w-[58%] transition-opacity duration-1000 ${shown ? 'opacity-100' : 'opacity-0'}`}>
            <HobbyScene id="quad" bare run={!reduce && visible && !hidden} />
          </div>
        )}
      </div>
      <p className="absolute bottom-3 right-4 z-10 hidden text-xs text-gray-600 dark:text-gray-400 lg:block sm:right-6">
        Sample FPV build animation, not a shop part. <Link href="/drones" className="underline underline-offset-2 hover:no-underline">See drones</Link>
      </p>
    </>
  );
}
