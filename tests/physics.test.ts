import { describe, expect, it } from 'vitest';
import { BALL_RADIUS, createBall } from '../src/sim/ball';
import { DRAG, FIXED_DT, FLOOR_BOUNCE, GRAVITY, stepBall } from '../src/sim/physics';
import { expectClose } from './helpers';

describe('physics', () => {
  it('matches a hand-computed gravity/drag/bounce trajectory within 1e-3', () => {
    expect(FIXED_DT).toBeCloseTo(1 / 60, 12);
    expect(GRAVITY).toBe(9.8);
    expect(DRAG).toBe(0.02);
    expect(FLOOR_BOUNCE).toBe(0.6);

    let ball = createBall(0, 0, 2, 6, -3, 0);
    for (let i = 0; i < 40; i++) ball = stepBall(ball);
    expectClose(ball.x, 3.9727847369603753);
    expectClose(ball.y, -1.9863923684801876);
    expectClose(ball.z, 0.2837665967851263);
    expectClose(ball.vx, 5.920517811197866);
    expectClose(ball.vy, -2.960258905598933);
    expectClose(ball.vz, 3.11088855560123);

    for (let i = 40; i < 120; i++) ball = stepBall(ball);
    expectClose(ball.x, 11.761168557146275);
    expectClose(ball.y, -5.880584278573138);
    expectClose(ball.z, 0.14463966340270668);
    expectClose(ball.vx, 5.76469819492207);
    expectClose(ball.vy, -2.882349097461035);
    expectClose(ball.vz, -0.8660699908441007);

    const dampedVx = 6 * Math.pow(1 - DRAG * FIXED_DT, 120);
    expectClose(ball.vx, dampedVx);

    const falling = createBall(0, 4, 0.13, 0, 0, -6);
    const bounced = stepBall(falling);
    const impactVz = -6 * (1 - DRAG * FIXED_DT) - GRAVITY * FIXED_DT;
    expect(bounced.x).toBe(0);
    expect(bounced.y).toBe(4);
    expect(bounced.z).toBe(BALL_RADIUS);
    expect(bounced.vz).toBeCloseTo(-impactVz * FLOOR_BOUNCE, 12);
    expect(bounced.vz).toBeGreaterThan(0);
  });
});
