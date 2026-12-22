import { describe, expect, it } from 'vitest';
import { createBall } from '../src/sim/ball';
import { createMatch, step } from '../src/sim/match';
import { isOutOfBounds } from '../src/sim/rules';
import { expectPoint } from './helpers';

describe('out of bounds', () => {
  it('flags OOB, reports last in-bounds pos and resets ball+possession to opponent', () => {
    const state = createMatch(11);
    state.possession = 'user';
    state.possessionTicks = 123;
    state.ball = createBall(3, 3.3, 1.4, 0, 12, 0);

    const first = step(state);
    expect(first).toEqual([]);
    expect(state.tick).toBe(1);
    const lastInBounds = { ...state.ball };
    expect(isOutOfBounds(lastInBounds)).toBe(false);
    expect(lastInBounds.y).toBeGreaterThan(3.49);
    expect(lastInBounds.y).toBeLessThanOrEqual(3.5);

    const second = step(state);
    expect(second).toHaveLength(1);
    const event = second[0];
    expect(event.tick).toBe(2);
    expect(event.type).toBe('outOfBounds');
    expect(event.team).toBe('user');
    expect(event.pos).toBeDefined();
    expectPoint(event.pos!, lastInBounds, 1e-12);
    expectPoint(state.ball, lastInBounds, 1e-12);
    expect(state.ball.vx).toBe(0);
    expect(state.ball.vy).toBe(0);
    expect(state.ball.vz).toBe(0);
    expect(state.possession).toBe('ai');
    expect(state.possessionTicks).toBe(0);
    expect(state.score).toEqual({ user: 0, ai: 0 });
    expect(state.lastInBounds).toEqual(event.pos);
  });

  it('handles x and negative-y boundaries and flips ai possession to user', () => {
    const aiOverEndLine = createMatch(12);
    aiOverEndLine.possession = 'ai';
    aiOverEndLine.ball = createBall(11.8, 2.0, 1.5, 30, 0, 0);
    const ev1 = step(aiOverEndLine);
    expect(ev1.map((e) => [e.type, e.team])).toEqual([['outOfBounds', 'ai']]);
    expect(ev1[0].pos!.x).toBeCloseTo(11.8, 9);
    expect(aiOverEndLine.possession).toBe('user');
    expectPoint(aiOverEndLine.ball, ev1[0].pos!);
    expect(aiOverEndLine.score).toEqual({ user: 0, ai: 0 });

    const negativeY = createMatch(13);
    negativeY.possession = 'user';
    negativeY.ball = createBall(3, -3.3, 1.5, 0, -12, 0);
    expect(step(negativeY)).toEqual([]);
    const lastY = negativeY.ball.y;
    expect(lastY).toBeLessThan(-3.49);
    expect(lastY).toBeGreaterThanOrEqual(-3.5);
    const ev2 = step(negativeY);
    expect(ev2.map((e) => [e.type, e.team])).toEqual([['outOfBounds', 'user']]);
    expect(ev2[0].pos!.y).toBe(lastY);
    expect(negativeY.ball.y).toBe(lastY);
    expect(negativeY.possession).toBe('ai');

    const behindAiBaseline = createMatch(14);
    behindAiBaseline.possession = 'user';
    behindAiBaseline.ball = createBall(0.2, 2.0, 1.5, -30, 0, 0);
    const ev3 = step(behindAiBaseline);
    expect(ev3.map((e) => [e.type, e.team])).toEqual([['outOfBounds', 'user']]);
    expect(ev3[0].pos!.x).toBeCloseTo(0.2, 9);
  });

  it('does not fire inside the boundary', () => {
    expect(isOutOfBounds({ x: 0, y: 3.5, z: 1 })).toBe(false);
    expect(isOutOfBounds({ x: 0, y: 0, z: 1 })).toBe(false);
    expect(isOutOfBounds({ x: 12, y: 0, z: 1 })).toBe(false);
    expect(isOutOfBounds({ x: 12.001, y: 0, z: 1 })).toBe(true);
    expect(isOutOfBounds({ x: -0.001, y: 0, z: 1 })).toBe(true);
    expect(isOutOfBounds({ x: 6, y: -3.501, z: 1 })).toBe(true);
  });

  it('flags a ball behind the goal line without scoring as OOB', () => {
    const state = createMatch(15);
    state.possession = 'user';
    state.ball = createBall(11.8, 1.5, 1.5, 36, 0, 0);
    const events = step(state);
    expect(events.map((e) => [e.type, e.team])).toEqual([['outOfBounds', 'user']]);
    expect(events[0].pos!.x).toBeCloseTo(11.8, 9);
    expect(state.score).toEqual({ user: 0, ai: 0 });
    expect(state.possession).toBe('ai');
  });
});
