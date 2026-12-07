// Which kits, templates and bought parts belong on /drones and /robotics. Pure ids (no geometry), so both routes stay light.
// dronesRobotics.test.ts checks every id exists and is shown in the shop.
import type { PartCategory } from './parts.ts';
import { shopCat } from './catalog.ts';

const shown = (ids: string[]) => ids.filter((id) => shopCat(id)); // third-party kits are hidden (catalog.ts HIDDEN_KITS)

export type HobbyTopic = 'drones' | 'robotics';
export type DemoId = 'quad' | 'cinewhoop' | 'tri' | 'hex' | 'plane' | 'biped' | 'quadruped' | 'arm' | 'hand' | 'rover' | 'pet' | 'jumper' | 'writer' | 'wheel' | 'treatball' | 'boat' | 'catapult' | 'spinner' | 'marble';

/** robotics kits grouped by level; /drones has no levels */
export const ROBOT_LEVELS: { title: string; blurb: string; kits: string[]; templates?: string[]; link?: { href: string; label: string } }[] = [
  { title: 'Pet and toy', blurb: 'Desk pets and transformable toys: the easiest place to start.', kits: shown(['desk-pet', 'stack-chan', 'transformer-kit', 'car-robot', 'rolling-companion-kit']) },
  { title: 'Hobby', blurb: 'Wheeled rovers and RC cars you drive.', kits: shown(['rover-kit', 'rc-car', 'open-rc-car']), link: { href: '/shop?cat=boats', label: 'RC boat hulls and pool boats are in the shop under Boats' } },
  { title: 'Advanced', blurb: 'Walking robots and a six-axis arm: many servos, careful assembly.', kits: shown(['robot-dog', 'humanoid-biped', 'so101-arm']), templates: ['robot-hand', 'writing-arm'] },
];

// demo: [id, title, honest note]; each is a "Play demo" animation, never a flight or load test
export const HOBBY_DEMOS: Record<HobbyTopic, [DemoId, string, string][]> = {
  drones: [
    ['quad', 'FPV racing and freestyle quad', 'Shown as a typical 5 inch layout; we print the 3 inch class (76.2 mm props) from the frame template or the FPV 3-inch kit. Simulate hover in the builder covers the 4-motor plate example only.'],
    ['cinewhoop', 'Cinewhoop (ducted)', 'The 65/75 mm whoop kit has ducts around 31 mm props. No flight simulation for it yet.'],
    ['tri', 'Tricopter layout', 'Three arms from the multirotor frame template. The tail-tilt servo is not part of the print. No flight simulation for this layout.'],
    ['hex', 'Hexacopter layout', 'Six arms from the multirotor frame template, up to 3 inch props to fit our 220 mm bed. No flight simulation for this layout.'],
    ['jumper', 'Jumping drone (concept)', 'Animation only, a concept build: a printed body and wing mounts, with a bought coil spring and two bought motors. It compresses, launches, hovers on its rotors, lands on the spring and hops again. No flight or jump result is claimed.'],
    ['plane', 'Fixed-wing glide', 'Animation only: we do not offer a fixed-wing kit or template yet. Describe one in the AI chat or on the idea form and we will say if it is printable.'],
  ],
  robotics: [
    ['pet', 'Desk pet', 'Wags and looks around. A concept animation: our own desk pet kit is planned, none is on sale yet.'],
    ['rover', 'Wheeled rover', 'Drives a loop. Rover kit, wheel and chassis templates. We have no tracked chassis yet.'],
    ['biped', 'Biped walker', 'A cyclic joint gait, a concept animation: our own biped kit is planned, none is on sale yet. A walking robot needs tuning on your own servos.'],
    ['quadruped', 'Quadruped walker', 'Diagonal trot, a concept animation: our own quadruped kit is planned, none is on sale yet.'],
    ['arm', 'Robot arm, pick and place', 'Picks a block up and puts it down on the other side, in a loop. A concept animation: our own six-axis arm is planned; the writing arm template is available now.'],
    ['writer', 'Writing arm', 'Writes \'Hello\' in ink on a sheet of paper, lifts the pen between letters and loops. Animation only: the writing-arm template prints the links, base and pen clamp; servos, pen and controller are yours.'],
    ['hand', 'Robotic hand', 'Fingers curl around a ball. The finger template prints the link bars of one finger; pins, tendon and servo are yours.'],
  ],
};

/** Demos shown on /shop (pets, boats, moving toys), same tap-to-load tiles. [id, title, honest note] */
export const SHOP_DEMOS: [DemoId, string, string][] = [
  ['wheel', 'Hamster wheel', 'The running wheel spins on its stand. Animation only; fit a bought 608 bearing and check the wheel size suits your hamster.'],
  ['treatball', 'Treat ball', 'A treat ball rolls and drops a treat through its hole. Animation only, no hamster involved.'],
  ['boat', 'RC boat hull', 'A hull cuts across the water with a wake. Animation only: seal the print and check buoyancy before it goes near water.'],
  ['catapult', 'Desk catapult', 'The arm swings and tosses a soft ball in an arc. Animation only; aim it away from faces.'],
  ['spinner', 'Gear fidget spinner', 'Two meshing gear spinners turn together. Animation only; bearings are bought parts.'],
  ['marble', 'Marble run piece', 'A marble rolls down a zigzag ramp and loops back. Animation only.'],
];

export const HOBBY_PAGES: Record<HobbyTopic, { kits: string[]; templates: string[]; partCategories: PartCategory[] }> = {
  drones: {
    kits: shown(['whoop-kit', 'heli-kit', 'pocket-drone', 'fpv-3in-kit']),
    templates: ['multirotor-frame', 'fpv-frame-3in', 'drone-camera-mount', 'motor-mount', 'prop-guard', 'landing-gear', 'spring-leg-mount', 'battery-tray', 'gps-antenna-mount'],
    partCategories: ['motor', 'prop', 'fc-esc', 'camera', 'gps', 'battery'],
  },
  robotics: {
    kits: ROBOT_LEVELS.flatMap((l) => l.kits),
    templates: ['robot-hand', 'writing-arm', 'robot-finger', 'robot-gripper', 'servo-bracket', 'sensor-mount', 'motor-wheel', 'motor-mount', 'robot-chassis', 'spacer-set', 'rc-bumper'],
    partCategories: ['gearmotor', 'servo', 'board', 'wheel', 'hardware'],
  },
};

export const SIMULATE_HOVER_HREF = '/playground?mode=build&example=drone-plate&sim=1';
