'use client';
// The landing's sample kit, live-customisable in place: the same viewer and panel as /shop/<id>. three loads only through this dynamic import, on phones too.
import dynamic from 'next/dynamic';

const ProductDetail = dynamic(() => import('./ProductDetail'), {
  ssr: false,
  loading: () => <div role="status" aria-label="Loading 3D viewer" className="h-96 animate-pulse rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900" />,
});

export default function KitHero({ id }: { id: string }) {
  return <ProductDetail id={id} embedded />;
}
