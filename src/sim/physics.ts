import { BALL_RADIUS } from './ball';
import type { Ball } from './ball';

export const FIXED_DT = 1 / 60;
export const GRAVITY = 9.8;
export const DRAG = 0.02;
export const FLOOR_BOUNCE = 0.6;

export function stepBall(ball: Ball): Ball {
  const dt = FIXED_DT;
  const damp = 1 - DRAG * dt;
  const vx = ball.vx * damp;
  const vy = ball.vy * damp;
  const vz = ball.vz * damp - GRAVITY * dt;
  const x = ball.x + vx * dt;
  const y = ball.y + vy * dt;
  const z = ball.z + vz * dt;
  if (z < BALL_RADIUS && vz < 0) {
    return { x, y, z: BALL_RADIUS, vx, vy, vz: -vz * FLOOR_BOUNCE };
  }
  return { x, y, z, vx, vy, vz };
}
