export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Keyframe extends Vec3 {
  tick: number;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export const EASE_TICKS = 6;

export function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}

function pointOf(frame: Keyframe): Vec3 {
  return { x: frame.x, y: frame.y, z: frame.z };
}

export function sampleKeyframes(frames: readonly Keyframe[], tick: number): Vec3 {
  if (frames.length === 0) return { x: 0, y: 0, z: 0 };
  const first = frames[0];
  if (tick <= first.tick) return pointOf(first);
  const last = frames[frames.length - 1];
  if (tick >= last.tick) return pointOf(last);
  let lo = 0;
  let hi = frames.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].tick <= tick) lo = mid;
    else hi = mid;
  }
  const a = frames[lo];
  const b = frames[hi];
  const span = b.tick - a.tick;
  const dur = Math.min(span, EASE_TICKS);
  const t = span <= 0 ? 1 : easeOut(Math.min(1, (tick - a.tick) / dur));
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}
