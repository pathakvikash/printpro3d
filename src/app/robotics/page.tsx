import type { Metadata } from 'next';
import PageShell from '@/components/PageShell';
import HobbyPage from '@/components/HobbyPage';

export const metadata: Metadata = { title: 'Robotics - robots, RC cars, wheels and mounts - PrintPro3D', description: 'Robot kits, RC cars, desk pets, wheels, motor mounts and brackets, 3D printed to order in India. Get the printed part, the 3D file or both.' };

export default function RoboticsPage() {
  return (
    <PageShell wide title="Robotics" lead="Robot and RC car kits, desk pets, wheels and mounts, printed to order. Pick a ready kit or size a part to your motors.">
      <HobbyPage topic="robotics" />
    </PageShell>
  );
}
