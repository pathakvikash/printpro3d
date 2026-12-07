'use client';
// Palette thumbnails, all static and cheap: the build-time poster PNG for templates, small inline stroke SVGs (same style as ../Icon) for shapes and bought parts.
import { useState } from 'react';
import Icon from '../Icon';

const G: Record<string, string> = {
  box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
  cylinder: 'M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3zM5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6',
  sphere: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12c0 1.7 4 3 9 3s9-1.3 9-3',
  cone: 'M12 3L4 18c0 1.7 3.6 3 8 3s8-1.3 8-3zM4 18c0-1.7 3.6-3 8-3s8 1.3 8 3',
  torus: 'M12 18c5.5 0 10-2.7 10-6s-4.5-6-10-6S2 8.7 2 12s4.5 6 10 6zM12 14.5c2.2 0 4-1.1 4-2.5s-1.8-2.5-4-2.5-4 1.1-4 2.5 1.8 2.5 4 2.5z',
  wedge: 'M3 18h18V8zM3 18l4-4M21 18',
  prop: 'M12 14a2 2 0 100-4 2 2 0 000 4zM12 10C9 7 6 5.5 3 7c1 3 5 4.3 9 3zM12 14c3 3 6 4.5 9 3-1-3-5-4.3-9-3zM10 12C7 9 5.500 6 7 3c3 1 4.3 5 3 9zM14 12c3 3 4.5 6 3 9-3-1-4.3-5-3-9z',
  gear: 'M4 8h9v8H4zM13 10h3v4h-3zM16 11h5v2h-5zM7 8V6h3v2zM7 16v2h3v-2z',
  Battery: 'M3 7h15v10H3zM18 10h3v4h-3zM7 10v4M10 10v4',
  ESC: 'M4 6h16v12H4zM8 10h8v4H8zM8 3v3M12 3v3M16 3v3',
  'Flight controller': 'M5 5h14v14H5zM9 9h6v6H9zM2 9h3M2 15h3M19 9h3M19 15h3M9 2v3M15 2v3M9 19v3M15 19v3',
  Camera: 'M3 8h4l2-3h6l2 3h4v11H3zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
  Payload: 'M4 8l8-4 8 4v8l-8 4-8-4zM9 6l8 4M12 12v8',
};

export type Thumb = { poster?: string; glyph: string };

export default function PartThumb({ thumb, className = '' }: { thumb: Thumb; className?: string }) {
  const [bad, setBad] = useState(false);
  const box = `pointer-events-none flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-md bg-gray-100 dark:bg-gray-800 ${className}`;
  if (thumb.poster && !bad)
    // eslint-disable-next-line @next/next/no-img-element
    return <span data-thumb className={box}><img src={`/models/poster/${thumb.poster}.png`} alt="" width={640} height={480} loading="lazy" decoding="async" draggable={false} onError={() => setBad(true)} className="h-full w-full object-contain p-1" /></span>;
  return (
    <span data-thumb className={box}>
      {G[thumb.glyph]
        ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-3/5 w-3/5 text-indigo-700 dark:text-indigo-300"><path d={G[thumb.glyph]} /></svg>
        : <Icon name="cube" className="h-8 w-8 text-indigo-700 dark:text-indigo-300" />}
    </span>
  );
}
