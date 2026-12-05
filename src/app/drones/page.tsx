import type { Metadata } from 'next';
import Link from 'next/link';
import PageShell from '@/components/PageShell';
import KitHero from '@/components/KitHero';
import CompleteBuilds from '@/components/CompleteBuilds';

export const metadata: Metadata = { title: 'Drones - 3D printed kits - PrintPro3D', description: 'Printed drone frames and parts, made to order. Change the size in 3D, then order.' };

export default function Page() {
  return (
    <PageShell wide title="Drones" lead="Printed frames and parts for FPV, whoop, pocket and helicopter builds. Change the sample below, then order it.">
      <KitHero id="fpv-3in-kit" />
      <CompleteBuilds featured="drones" id="drones-kits-h" title="All drones kits" lead="Every printed part, ready to assemble. Electronics listed separately." />
      <p className="text-sm text-gray-600 dark:text-gray-400">Motors, props and flight electronics are sold separately. <Link href="/shop#parts-h" className="font-medium text-indigo-600 underline underline-offset-4 hover:no-underline dark:text-indigo-400">See electronics and parts</Link> (enquire for price).</p>
    </PageShell>
  );
}
