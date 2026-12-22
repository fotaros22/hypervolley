export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Ball extends Vec3 {
  vx: number;
  vy: number;
  vz: number;
}

export const BALL_RADIUS = 0.12;
export const BALL_MASS = 0.28;

export function createBall(
  x = 0,
  y = 0,
  z = BALL_RADIUS,
  vx = 0,
  vy = 0,
  vz = 0,
): Ball {
  return { x, y, z, vx, vy, vz };
}

export function ballAt(pos: Vec3): Ball {
  return { x: pos.x, y: pos.y, z: pos.z, vx: 0, vy: 0, vz: 0 };
}
