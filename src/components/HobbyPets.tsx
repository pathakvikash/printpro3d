'use client';
// TODO(stub): replaced by the real animation. Animation only (not a physics result); procedural parts, no assets.
import type { View } from './HobbyKit';

export function HamsterWheel() { return null; }
export function TreatBall() { return null; }

export const VIEWS: Record<string, View> = {
  wheel: { dir: [1.6, 0.8, 2.4], at: [0, 0.45, 0], half: [0.6, 0.55, 0.5], ground: 1.0 },
  treatball: { dir: [1.6, 0.9, 2.4], at: [0, 0.3, 0], half: [0.9, 0.35, 0.5], ground: 1.0 },
};
