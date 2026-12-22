import { describe, expect, it } from 'vitest';
import { BALL_RADIUS, createBall } from '../src/sim/ball';
import { createMatch, step } from '../src/sim/match';
import { expectClose, expectPoint } from './helpers';

describe('goal detection', () => {
  it('scores for user when crossing x=12 from x<12 inside net bounds', () => {
    const state = createMatch(1);
    state.possession = 'user';
    state.ball = createBall(11.5, 0, 1.5, 36, 0, 0);
    const events = step(state);
    expect(events.map((e) => [e.type, e.team])).toEqual([['goal', 'user']]);
    expect(events[0].tick).toBe(1);
    expect(events[0].pos!.x).toBe(12);
    expect(events[0].pos!.y).toBeCloseTo(0, 6);
    expectClose(events[0].pos!.z, 1.4977, 1e-2);
    expect(state.score).toEqual({ user: 1, ai: 0 });
    expect(state.possession).toBe('ai');
    expectPoint(state.ball, { x: 10, y: 0, z: BALL_RADIUS });
    expect(state.ball.vx).toBe(0);
    expect(state.ball.vy).toBe(0);
    expect(state.ball.vz).toBe(0);
  });

  it('scores for ai when crossing x=0 from x>0 inside net bounds', () => {
    const state = createMatch(2);
    state.possession = 'ai';
    state.ball = createBall(0.5, 0, 1.5, -36, 0, 0);
    const events = step(state);
    expect(events.map((e) => [e.type, e.team])).toEqual([['goal', 'ai']]);
    expect(events[0].pos!.x).toBe(0);
    expect(state.score).toEqual({ user: 0, ai: 1 });
    expect(state.possession).toBe('user');
    expectPoint(state.ball, { x: 2, y: 0, z: BALL_RADIUS });
  });

  it('ignores crossings from the wrong side of either goal plane', () => {
    const behindUserGoal = createMatch(3);
    behindUserGoal.ball = createBall(12.4, 0, 1.5, -30, 0, 0);
    expect(step(behindUserGoal).some((e) => e.type === 'goal')).toBe(false);

    const behindAiGoal = createMatch(4);
    behindAiGoal.ball = createBall(-0.4, 0, 1.5, 30, 0, 0);
    expect(step(behindAiGoal).some((e) => e.type === 'goal')).toBe(false);
    expect(behindAiGoal.score).toEqual({ user: 0, ai: 0 });
  });

  it('ignores crossings outside the net y/z bounds', () => {
    const cases = [
      createBall(11.5, 1.201, 1.5, 36, 0, 0),
      createBall(11.5, -1.201, 1.5, 36, 0, 0),
      createBall(11.5, 0, 0.9, 36, 0, 0),
      createBall(11.5, 0, 2.3, 36, 0, 0),
      createBall(0.5, 1.201, 1.5, -36, 0, 0),
      createBall(0.5, 0, 2.3, -36, 0, 0),
    ];
    for (const ball of cases) {
      const state = createMatch(5);
      state.ball = ball;
      expect(step(state).some((e) => e.type === 'goal')).toBe(false);
      expect(state.score).toEqual({ user: 0, ai: 0 });
    }
  });

  it('accepts the inclusive net boundary y=+-1.2', () => {
    for (const y of [1.2, -1.2]) {
      const state = createMatch(6);
      state.ball = createBall(11.5, y, 1.5, 36, 0, 0);
      const events = step(state);
      expect(events.map((e) => e.type)).toEqual(['goal']);
      expect(events[0].pos!.y).toBeCloseTo(y, 9);
    }
  });
});
