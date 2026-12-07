'use client';
// Procedural animations for /drones and /robotics ("Play demo"). No assets, no downloads. This is an ANIMATION, not a physics result.
// Loaded through next/dynamic from HobbyDemo only after a tap, so three never reaches the first load of those routes.
import { useEffect } from 'react';
import SafeCanvas from './WebGLCanvas';
import { CameraRig, Stage, disposeMaterials } from './HobbyKit';
import { DroneScene } from './HobbyDrones';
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
    default: return <DroneScene id={id} />;
  }
}

// camera per demo, framed on the model and the space its motion covers; ground = radius of the soft floor disc (0: none)
type View = { pos: [number, number, number]; at: [number, number, number]; ground: number; shadow?: number };
const VIEW: Record<DemoId, View> = {
  quad: { pos: [1.75, 1.4, 2.1], at: [0, 0.4, 0], ground: 1.15, shadow: 2 },
  cinewhoop: { pos: [1.7, 1.3, 2.0], at: [0, 0.38, 0], ground: 1.05, shadow: 2 },
  tri: { pos: [1.75, 1.4, 2.1], at: [0, 0.4, 0], ground: 1.15, shadow: 2 },
  hex: { pos: [2.0, 1.6, 2.5], at: [0, 0.42, 0], ground: 1.25, shadow: 2 },
  plane: { pos: [0, 2.0, 4.2], at: [0, 0.95, 0], ground: 1.7, shadow: 2.6 },
  jumper: { pos: [2.2, 1.5, 3.4], at: [0, 0.68, 0], ground: 0.9, shadow: 2 },
  biped: { pos: [1.5, 1.1, 2.7], at: [0, 0.62, 0], ground: 1.1 },
  quadruped: { pos: [1.8, 1.1, 2.8], at: [0, 0.48, 0], ground: 1.3 },
  arm: { pos: [1.4, 2.0, 3.2], at: [0.3, 0.62, 0], ground: 1.5 },
  hand: { pos: [1.9, 1.3, 2.2], at: [0, 0.75, 0.1], ground: 0 },
  rover: { pos: [0, 2.3, 2.7], at: [0, 0.1, 0], ground: 1.35 },
  pet: { pos: [1.5, 0.9, 2.2], at: [0.05, 0.3, 0], ground: 0.8 },
};

// run=false: demand loop, so the scene draws once (the still pose) and the GPU idles. Transparent: the tile behind sets light/dark.
export default function HobbyScene({ id, run }: { id: DemoId; run: boolean }) {
  const v = VIEW[id];
  useEffect(() => disposeMaterials, []);
  return (
    <SafeCanvas frameloop={run ? 'always' : 'demand'} dpr={[1, 1.5]} camera={{ position: v.pos, fov: 38 }} onCreated={({ camera }) => camera.lookAt(...v.at)}>
      <Stage v={v} run={run} />
      <CameraRig pos={v.pos} at={v.at} run={run} />
      <Scene id={id} />
    </SafeCanvas>
  );
}
