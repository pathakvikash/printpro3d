'use client';
// TODO(stub): replaced by the real animation. Animation only (not a physics result); procedural parts, no assets.
import type { View } from './HobbyKit';

export function Catapult() { return null; }
export function Spinner() { return null; }
export function Marble() { return null; }

export const VIEWS: Record<string, View> = {
  catapult: { dir: [1.6, 0.8, 2.6], at: [0, 0.3, 0], half: [0.8, 0.5, 0.5], ground: 1.0 },
  spinner: { dir: [0.4, 1.8, 1.8], at: [0, 0.1, 0], half: [0.6, 0.2, 0.4], ground: 0.8 },
  marble: { dir: [1.5, 0.9, 2.6], at: [0, 0.5, 0], half: [0.6, 0.6, 0.4], ground: 0.9 },
};
