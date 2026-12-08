import type { Metadata } from 'next';
import Link from 'next/link';
import PageShell from '@/components/PageShell';
import MotorShelf from '@/components/MotorShelf';
import ShopCatalogs from '@/components/ShopCatalogs';
import ShopDemos from '@/components/ShopDemos';
import KitCompare from '@/components/product/KitCompare';
import { ProductGrid } from '@/components/product/ProductCard';
import { ChipLinks, SectionHead } from '@/components/ui/kit';
import { shopProducts } from '@/lib/productData';

export const metadata: Metadata = { title: 'Shop - 3D printing, laser cutting and materials - PrintPro3D', description: 'Drone, RC, robotics, toy and hobby parts printed to order, plus filament, resin and laser sheets by enquiry.' };

export default function ShopPage() {
  const { kits, templates, items } = shopProducts();
  const chips = [
    { href: '#kits', label: 'Kits', count: kits.length },
    { href: '#configurable', label: 'Configurable parts', count: templates.length },
    { href: '#shop-demos', label: 'Demos' },
    { href: '#ready', label: 'Ready-made parts', count: items.length },
    { href: '#parts-h', label: 'Electronics' },
    { href: '#supplies', label: 'Materials' },
  ];
  return (
    <PageShell wide title="Shop" lead="Drone, RC, robotics and hobby parts, printed to order in India. Every price shown is the starting price; you see the exact total before you order.">
      <ChipLinks items={chips} label="Jump to a group" />
      <div className="space-y-14 pt-6">
        <section id="kits" aria-labelledby="kits-h" className="scroll-mt-24 space-y-6">
          <SectionHead id="kits-h" eyebrow="Kits" icon="cube" title="Complete printed kits" lead="Every printed part, ready to assemble. Electronics are listed separately and not included." />
          <ProductGrid items={kits} />
          <h3 id="compare-h" className="text-lg font-semibold text-gray-900 dark:text-white">Compare kits</h3>
          <KitCompare kits={kits} id="compare-h" />
        </section>
        <section id="configurable" aria-labelledby="configurable-h" className="scroll-mt-24 space-y-6">
          <SectionHead id="configurable-h" eyebrow="Configurable parts" icon="ruler" title="Parts sized to your measurements" lead="Change the size, see the price move, then request a quote." />
          <ProductGrid items={templates} />
        </section>
        <ShopDemos />
        {items.length > 0 && (
          <section id="ready" aria-labelledby="ready-h" className="scroll-mt-24 space-y-6">
            <SectionHead id="ready-h" eyebrow="Ready-made parts" icon="tag" title="Ready-made designs" lead="Fixed designs at a fixed price per piece." />
            <ProductGrid items={items} />
          </section>
        )}
        <MotorShelf />
        <ShopCatalogs />
        <p className="text-sm text-gray-600 dark:text-gray-400">Need many pieces or something not listed? <Link href="/request" className="font-medium text-indigo-600 underline underline-offset-4 dark:text-indigo-400">Describe it and we will quote it</Link>.</p>
      </div>
    </PageShell>
  );
}
