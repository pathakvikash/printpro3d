'use client';
// Procedural animations for /drones and /robotics ("Play demo"). No assets, no downloads. This is an ANIMATION, not a physics result.
// Loaded through next/dynamic from HobbyDemo only after a tap, so three never reaches the first load of those routes.
import { useEffect } from 'react';

import SafeCanvas from './WebGLCanvas';
import { CameraRig, Stage, disposeMaterials, type View } from './HobbyKit';
import { DroneScene } from './HobbyDrones';
import { WritingArm } from './HobbyWriter';
import { HamsterWheel, TreatBall } from './HobbyPets';
import { Boat } from './HobbyWater';
import { Catapult, Spinner, Marble } from './HobbyToys';
import { VIEWS as WRITER_VIEWS } from './HobbyWriter';
import { VIEWS as PET_VIEWS } from './HobbyPets';
import { VIEWS as WATER_VIEWS } from './HobbyWater';
import { VIEWS as TOY_VIEWS } from './HobbyToys';
import { Arm, Biped, Hand, Pet, Quadruped, Rover } from './HobbyRobots';

export type { DemoId } from '@/lib/dronesRobotics';
import type { DemoId } from '@/lib/dronesRobotics';

function Scene({ id }: { id: DemoId }) {
  switch (id) {
    case 'biped': return <Biped />;
    case 'quadruped': return <Quadruped />;
    case 'arm': return <Arm />;
    case 'hand': return <Hand />;
    case 'rover': return <Rover />;
    case 'pet': return <Pet />;
    case 'writer': return <WritingArm />;
    case 'wheel': return <HamsterWheel />;
    case 'treatball': return <TreatBall />;
    case 'boat': return <Boat />;
    case 'catapult': return <Catapult />;
    case 'spinner': return <Spinner />;
    case 'marble': return <Marble />;
    default: return <DroneScene id={id} />;
  }
}

// camera per demo (with follow, `at` is the aim when the model is at the origin): view direction, centre and half-size of the box the model sweeps through its motion (CameraRig fits it to the
// tile); ground = radius of the soft floor disc (0: none)
const VIEW: Record<string, View> = {
  ...WRITER_VIEWS, ...PET_VIEWS, ...WATER_VIEWS, ...TOY_VIEWS,
  quad: { follow: 0.85, dir: [1.75, 1.2, 2.1], at: [0, 0.4, 0], half: [0.68, 0.25, 0.68], ground: 1.0, shadow: 1.6 },
  cinewhoop: { follow: 0.85, dir: [1.7, 1.2, 2.0], at: [0, 0.35, 0], half: [0.5, 0.25, 0.5], ground: 0.9, shadow: 1.6 },
  tri: { follow: 0.85, dir: [1.75, 1.2, 2.1], at: [0, 0.38, 0], half: [0.6, 0.25, 0.6], ground: 1.0, shadow: 1.6 },
  hex: { follow: 0.85, dir: [2.0, 1.4, 2.5], at: [0, 0.42, 0], half: [0.74, 0.3, 0.74], ground: 1.1, shadow: 1.6 },
  plane: { follow: 0.75, dir: [0.4, 1.0, 4.2], at: [0, 0.58, 0], half: [1.0, 0.3, 0.9], ground: 1.3, shadow: 2.6 },
  jumper: { follow: 1, dir: [2.2, 0.9, 3.4], at: [0, 0.6, 0], half: [0.3, 0.74, 0.6], ground: 0.8, shadow: 2 },
  biped: { dir: [1.5, 1.0, 2.7], at: [0, 0.72, 0], half: [0.4, 0.72, 0.32], ground: 1.0 },
  quadruped: { dir: [1.8, 1.0, 2.8], at: [0, 0.43, 0], half: [0.68, 0.5, 0.4], ground: 1.1 },
  arm: { dir: [1.4, 1.5, 3.2], at: [0.3, 0.72, 0.1], half: [0.64, 0.76, 0.7], ground: 1.3 },
  hand: { dir: [1.1, 0.5, 2.4], at: [-0.04, 0.62, 0.1], half: [0.36, 0.92, 0.3], ground: 0 },
  rover: { follow: 0.6, dir: [0.6, 1.5, 2.7], at: [0, 0.18, 0], half: [0.66, 0.2, 0.66], ground: 0.95 },
  pet: { dir: [1.5, 0.8, 2.2], at: [0.06, 0.47, 0], half: [0.82, 0.56, 0.36], ground: 0.8 },
};

// run=false: demand loop, so the scene draws once (the still pose) and the GPU idles. Transparent: the tile behind sets light/dark.
export default function HobbyScene({ id, run, bare = false }: { id: DemoId; run: boolean; bare?: boolean }) {
  const v = bare ? { ...VIEW[id], ground: 0 } : VIEW[id]; // bare: no floor disc or contact shadow (the home hero)
  useEffect(() => disposeMaterials, []);
  return (
    <SafeCanvas frameloop={run ? 'always' : 'demand'} dpr={[1, 1.5]} camera={{ position: v.dir, fov: 38 }}>
      <Stage v={v} run={run} />
      <CameraRig dir={v.dir} at={v.at} half={v.half} fill={1} follow={v.follow} run={run} />
      <Scene id={id} />
    </SafeCanvas>
  );
}
