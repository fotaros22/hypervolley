import { describe, expect, it } from 'vitest';
import { EASE_TICKS, easeOut, lerp, sampleKeyframes } from '../src/ui/viewerInterp';
import type { Keyframe } from '../src/ui/viewerInterp';

describe('viewer interpolation helper', () => {
  it('eases out between keyframes over 0.1s and clamps outside them', () => {
    const frames: Keyframe[] = [
      { tick: 10, x: 2, y: -1, z: 0.5 },
      { tick: 20, x: 6, y: 3, z: 1.5 },
      { tick: 40, x: 10, y: 1, z: 0 },
    ];
    expect(lerp(2, 10, 0.25)).toBeCloseTo(4, 9);
    expect(EASE_TICKS).toBe(6);
    expect(easeOut(0.5)).toBeCloseTo(0.875, 9);
    expect(sampleKeyframes(frames, 0)).toEqual({ x: 2, y: -1, z: 0.5 });
    expect(sampleKeyframes(frames, 10)).toEqual({ x: 2, y: -1, z: 0.5 });
    const half = sampleKeyframes(frames, 13);
    expect(half.x).toBeCloseTo(5.5, 9);
    expect(half.y).toBeCloseTo(2.5, 9);
    expect(half.z).toBeCloseTo(1.375, 9);
    expect(sampleKeyframes(frames, 16)).toEqual({ x: 6, y: 3, z: 1.5 });
    const late = sampleKeyframes(frames, 30);
    expect(late.x).toBeCloseTo(10, 9);
    expect(late.y).toBeCloseTo(1, 9);
    expect(late.z).toBeCloseTo(0, 9);
    expect(sampleKeyframes(frames, 100)).toEqual({ x: 10, y: 1, z: 0 });
    expect(sampleKeyframes([], 10)).toEqual({ x: 0, y: 0, z: 0 });
  });
});
