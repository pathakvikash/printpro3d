// Which kits, templates and bought parts belong on /drones and /robotics. Pure ids (no geometry), so both routes stay light.
// dronesRobotics.test.ts checks every id exists and is shown in the shop.
import type { PartCategory } from './parts.ts';

export type HobbyTopic = 'drones' | 'robotics';

export const HOBBY_PAGES: Record<HobbyTopic, { kits: string[]; templates: string[]; partCategories: PartCategory[] }> = {
  drones: {
    kits: ['whoop-kit', 'heli-kit', 'pocket-drone', 'fpv-3in-kit'],
    templates: ['fpv-frame-3in', 'drone-camera-mount', 'motor-mount', 'prop-guard', 'landing-gear', 'battery-tray', 'gps-antenna-mount'],
    partCategories: ['motor', 'prop', 'fc-esc', 'camera', 'gps', 'battery'],
  },
  robotics: {
    kits: ['transformer-kit', 'car-robot', 'desk-pet', 'stack-chan', 'rolling-companion-kit', 'robot-dog', 'humanoid-biped', 'so101-arm', 'rover-kit', 'rc-car', 'open-rc-car'],
    templates: ['motor-wheel', 'motor-mount', 'robot-chassis', 'servo-bracket', 'robot-gripper', 'spacer-set', 'rc-bumper'],
    partCategories: ['gearmotor', 'servo', 'board', 'wheel', 'hardware'],
  },
};

export const SIMULATE_HOVER_HREF = '/playground?mode=build&example=drone-plate&sim=1';
