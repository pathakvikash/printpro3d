import type { Metadata } from 'next';
import Link from 'next/link';
import PageShell from '@/components/PageShell';
import KitHero from '@/components/KitHero';
import CompleteBuilds from '@/components/CompleteBuilds';

export const metadata: Metadata = { title: 'Robots - 3D printed kits - PrintPro3D', description: 'Printed robot kits, made to order. Change the design in 3D, then order.' };

export default function Page() {
  return (
    <PageShell wide title="Robots" lead="Rovers, walkers, arms and desk robots. Change the sample below, then order it.">
      <KitHero id="rolling-companion-kit" />
      <CompleteBuilds featured="robots" id="robots-kits-h" title="All robots kits" lead="Every printed part, ready to assemble. Electronics listed separately." />
      <p className="text-sm text-gray-600 dark:text-gray-400">Servos, motors and wheels are sold separately. <Link href="/shop#parts-h" className="font-medium text-indigo-600 underline underline-offset-4 hover:no-underline dark:text-indigo-400">See electronics and parts</Link> (enquire for price).</p>
    </PageShell>
  );
}
