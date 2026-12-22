import { describe, expect, it } from 'vitest';
import { BALL_RADIUS, createBall } from '../src/sim/ball';
import { FIXED_DT } from '../src/sim/physics';
import { MATCH_TICKS, createMatch, formatClock, step } from '../src/sim/match';
import type { MatchState } from '../src/sim/match';
import { mulberry32 } from '../src/sim/rng';

describe('match clock', () => {
  it('hits 40:00 at tick 144000 and emits matchEnd exactly once', () => {
    expect(MATCH_TICKS).toBe(40 * 60 * 60);
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(MATCH_TICKS - 1)).toBe('39:59');
    expect(formatClock(MATCH_TICKS)).toBe('40:00');

    const state = createMatch(7);
    state.ball = createBall(3, 0, BALL_RADIUS);
    for (let i = 0; i < MATCH_TICKS - 1; i++) step(state);
    expect(state.tick).toBe(MATCH_TICKS - 1);
    expect(formatClock(state.tick)).toBe('39:59');
    expect(state.tick * FIXED_DT).toBeCloseTo(40 * 60 - FIXED_DT, 9);
    expect(state.ended).toBe(false);
    expect(state.events.some((e) => e.type === 'matchEnd')).toBe(false);

    const finalEvents = step(state);
    expect(state.tick).toBe(MATCH_TICKS);
    expect(state.ended).toBe(true);
    expect(formatClock(state.tick)).toBe('40:00');
    expect(state.tick * FIXED_DT).toBeCloseTo(40 * 60, 9);
    expect(finalEvents.at(-1)).toEqual({ tick: MATCH_TICKS, type: 'matchEnd', team: 'user' });
    expect(state.events.filter((e) => e.type === 'matchEnd')).toHaveLength(1);

    expect(step(state)).toEqual([]);
    expect(state.tick).toBe(MATCH_TICKS);
    expect(state.events.filter((e) => e.type === 'matchEnd')).toHaveLength(1);
  });
});

function scriptedRun(seed: number): MatchState {
  const state = createMatch(seed);
  state.ball = createBall(3, 0, BALL_RADIUS);
  while (!state.ended) {
    step(state);
    if (state.tick === 100) state.ball = createBall(11.5, 0, 1.5, 36, 0, 0);
    if (state.tick === 200) state.ball = createBall(3, 3.3, 1.0, 0, 12, 0);
    if (state.tick === 900) {
      state.possession = 'user';
      state.possessionTicks = 0;
      state.ball = createBall(3, 0, BALL_RADIUS);
    }
  }
  return state;
}

describe('determinism', () => {
  it('produces byte-identical event log JSON for the same seed', () => {
    const seed = 0xdecafbad;
    const a = scriptedRun(seed);
    const b = scriptedRun(seed);
    const jsonA = JSON.stringify(a.events);
    const jsonB = JSON.stringify(b.events);

    expect(jsonA).toBe(jsonB);
    expect(jsonA).toMatch(/^[\x00-\x7f]*$/);
    expect(jsonA.length).toBeGreaterThan(0);

    const types = new Set(a.events.map((e) => e.type));
    expect(types).toEqual(new Set(['goal', 'outOfBounds', 'possessionExpired', 'matchEnd']));
    expect(a.events[0]).toMatchObject({ tick: 101, type: 'goal', team: 'user' });
    expect(a.score).toEqual({ user: 1, ai: 0 });
    expect(a.events.at(-1)).toMatchObject({ tick: MATCH_TICKS, type: 'matchEnd' });
    expect(a.events).toEqual(b.events);

    const first = mulberry32(seed);
    const second = mulberry32(seed);
    for (let i = 0; i < 32; i++) expect(first()).toBe(second());
    const firstJson = JSON.stringify(a.events);
    expect(firstJson).toBe(jsonA);
  });
});
