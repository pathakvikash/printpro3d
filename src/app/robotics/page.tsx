import type { Metadata } from 'next';
import PageShell from '@/components/PageShell';
import HobbyPage from '@/components/HobbyPage';
import { HOBBY_PAGES } from '@/lib/dronesRobotics';
import { summaries } from '@/lib/productData';

export const metadata: Metadata = { title: 'Robotics - robots, RC cars, wheels and mounts - PrintPro3D', description: 'Robot kits, RC cars, desk pets, wheels, motor mounts and brackets, 3D printed to order in India. Get the printed part, the 3D file or both.' };

export default function RoboticsPage() {
  const { kits, templates } = HOBBY_PAGES.robotics;
  return (
    <PageShell wide title="Robotics" lead="Robot and RC car kits, desk pets, wheels and mounts, printed to order. Pick a ready kit or size a part to your motors.">
      <HobbyPage topic="robotics" kits={summaries(kits)} templates={summaries(templates)} />
    </PageShell>
  );
}
