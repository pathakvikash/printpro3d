'use client';

import { useRouter } from 'next/navigation';
import CompleteBuilds from './CompleteBuilds';
import MotorShelf from './MotorShelf';
import ShopCatalogs from './ShopCatalogs';
import ShopDemos from './ShopDemos';
import ShopOrder from './ShopOrder';

export default function ShopRoute() {
  const router = useRouter();
  return (
    <>
      <div className="mb-8"><CompleteBuilds featured="drones" anchor="drones" id="drones-h" title="Drones" lead="Frames and printed parts for FPV, whoop, pocket and helicopter builds." /></div>
      <div className="mb-8"><CompleteBuilds featured="robots" anchor="robots" id="robots-h" title="Robots" lead="Rovers, walkers, arms and desk robots. Every printed part, electronics listed separately." /></div>
      <div className="mb-8"><CompleteBuilds featured="rest" anchor="kits" id="kits-h" title="More builds" /></div>
      <ShopOrder onWholesale={() => router.push('/request')} />
      <ShopDemos />
      <MotorShelf />
      <ShopCatalogs />
    </>
  );
}
