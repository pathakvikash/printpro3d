'use client';
// "Watch it move" on /shop: pets, boats and moving toys. Same autoplay tiles as /drones and /robotics; the 3D loads only when a tile scrolls into view.
import { SHOP_DEMOS } from '@/lib/dronesRobotics';
import HobbyDemo from './HobbyDemo';
import { DemoBadge, SectionHead } from './ui/kit';

export default function ShopDemos() {
  return (
    <section id="shop-demos" aria-labelledby="shop-demos-h" className="mt-10 scroll-mt-24 space-y-6">
      <SectionHead id="shop-demos-h" eyebrow="Demos" title="Watch it move" lead="Hamster wheel, treat ball, RC boat and moving desk toys. A simple animated model; it starts when it scrolls into view and pauses off-screen." />
      <DemoBadge />
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SHOP_DEMOS.map(([id, title, note]) => <HobbyDemo key={id} id={id} title={title} note={note} />)}
      </ul>
    </section>
  );
}
