import { describe, expect, it } from 'vitest';
import { BALL_RADIUS, createBall } from '../src/sim/ball';
import { FIXED_DT } from '../src/sim/physics';
import { createMatch, step } from '../src/sim/match';
import { POSSESSION_TICKS } from '../src/sim/rules';
import { expectPoint } from './helpers';

describe('possession timer', () => {
  it('expires at exactly t=10s and resets to the opponent back third', () => {
    const state = createMatch(21);
    state.possession = 'user';
    state.ball = createBall(3, 0, BALL_RADIUS);

    for (let i = 0; i < POSSESSION_TICKS - 1; i++) {
      expect(step(state)).toEqual([]);
    }
    expect(state.tick).toBe(599);
    expect(state.possession).toBe('user');
    expect(state.possessionTicks).toBe(599);

    const events = step(state);
    expect(events).toHaveLength(1);
    const event = events[0];
    expect(event.tick).toBe(600);
    expect(event.type).toBe('possessionExpired');
    expect(event.team).toBe('user');
    expect(event.tick * FIXED_DT).toBeCloseTo(10, 9);
    expectPoint(event.pos!, { x: 10, y: 0, z: BALL_RADIUS }, 1e-12);
    expectPoint(state.ball, { x: 10, y: 0, z: BALL_RADIUS }, 1e-12);
    expect(state.ball.vx).toBe(0);
    expect(state.ball.vy).toBe(0);
    expect(state.ball.vz).toBe(0);
    expect(state.possession).toBe('ai');
    expect(state.possessionTicks).toBe(0);
    expect(state.score).toEqual({ user: 0, ai: 0 });
  });

  it('runs a fresh 10s clock for ai and resets to x=2 for user', () => {
    const state = createMatch(22);
    state.possession = 'ai';
    state.ball = createBall(10, 0, BALL_RADIUS);
    state.possessionTicks = POSSESSION_TICKS - 1;

    const events = step(state);
    expect(events).toHaveLength(1);
    expect(events[0].tick).toBe(1);
    expect(events[0].type).toBe('possessionExpired');
    expect(events[0].team).toBe('ai');
    expectPoint(events[0].pos!, { x: 2, y: 0, z: BALL_RADIUS }, 1e-12);
    expect(state.possession).toBe('user');
    expect(state.possessionTicks).toBe(0);
    expectPoint(state.ball, { x: 2, y: 0, z: BALL_RADIUS }, 1e-12);

    for (let i = 0; i < POSSESSION_TICKS - 1; i++) {
      expect(step(state)).toEqual([]);
    }
    expect(state.possession).toBe('user');
    const next = step(state);
    expect(next[0].tick).toBe(601);
    expect(next[0].type).toBe('possessionExpired');
    expect(next[0].team).toBe('user');
    expectPoint(next[0].pos!, { x: 10, y: 0, z: BALL_RADIUS }, 1e-12);
    expect(state.possession).toBe('ai');
  });

  it('switches the clock to the team whose half the ball is in', () => {
    const state = createMatch(23);
    state.possession = 'user';
    state.possessionTicks = 50;
    state.ball = createBall(9, 0, 1.5);
    expect(step(state)).toEqual([]);
    expect(state.possessionTicks).toBe(0);
    expect(state.possession).toBe('ai');

    state.ball = createBall(2, 0, 1.5);
    expect(step(state)).toEqual([]);
    expect(state.possessionTicks).toBe(0);
    expect(state.possession).toBe('user');
  });
});
