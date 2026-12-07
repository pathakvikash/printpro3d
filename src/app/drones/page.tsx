import type { Metadata } from 'next';
import PageShell from '@/components/PageShell';
import HobbyPage from '@/components/HobbyPage';
import KitHero from '@/components/KitHero';

export const metadata: Metadata = { title: 'Drones - printed frames, mounts and kits - PrintPro3D', description: 'Drone frames, camera and motor mounts and whoop, FPV and heli kits, 3D printed to order in India. Get the printed part, the 3D file or both.' };

export default function DronesPage() {
  return (
    <PageShell wide title="Drones" lead="Printed frames, mounts and kits for whoops, FPV quads and mini helicopters. Pick a ready kit or size a part to your motors.">
      <KitHero id="fpv-3in-kit" />
      <div className="mt-10" />
      <HobbyPage topic="drones" />
    </PageShell>
  );
}
