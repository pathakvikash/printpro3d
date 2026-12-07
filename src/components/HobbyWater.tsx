'use client';
// TODO(stub): replaced by the real animation. Animation only (not a physics result); procedural parts, no assets.
import type { View } from './HobbyKit';

export function Boat() { return null; }

export const VIEWS: Record<string, View> = {
  boat: { dir: [1.2, 0.9, 2.6], at: [0, 0.1, 0], half: [1.0, 0.3, 0.8], ground: 0 },
};
