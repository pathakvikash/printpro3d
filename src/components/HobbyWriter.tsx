'use client';
// TODO(stub): replaced by the real animation. Animation only (not a physics result); procedural parts, no assets.
import type { View } from './HobbyKit';

export function WritingArm() { return null; }

export const VIEWS: Record<string, View> = {
  writer: { dir: [1.3, 1.2, 2.6], at: [0, 0.3, 0], half: [0.8, 0.5, 0.6], ground: 1.2 },
};
