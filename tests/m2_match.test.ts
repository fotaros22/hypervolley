import { describe, expect, it } from 'vitest';
import { getPlayer } from '../src/data/players';
import { MATCH_TICKS, createFullMatch, simulateMatch, stepFullMatch } from '../src/sim/match';
import type { FullMatchConfig } from '../src/sim/match';

const twoVtwo: FullMatchConfig = {
  seed: 42,
  teams: {
    user: [getPlayer('fotaros'), getPlayer('ggnez')],
    ai: [getPlayer('bekar'), getPlayer('tasos')],
  },
};

describe('full match determinism', () => {
  it('same seed + teams + mode produces identical event logs', () => {
    const a = simulateMatch(twoVtwo);
    const b = simulateMatch(twoVtwo);
    expect(JSON.stringify(a.events)).toBe(JSON.stringify(b.events));
    expect(a.events).toEqual(b.events);
    expect(a.tick).toBe(MATCH_TICKS);
    expect(a.ended).toBe(true);
    expect(b.ended).toBe(true);
    expect(a.events.length).toBeGreaterThan(0);
    for (let i = 1; i < a.events.length; i++) {
      expect(a.events[i].tick).toBeGreaterThanOrEqual(a.events[i - 1].tick);
    }
    const types = new Set(a.events.map((e) => e.type));
    for (const t of ['goal', 'shot', 'save', 'pass', 'touch', 'perkFired', 'possessionExpired', 'matchEnd']) {
      expect(types.has(t as never)).toBe(true);
    }
  });

  it('stepFullMatch is a no-op after matchEnd', () => {
    const state = createFullMatch(twoVtwo);
    while (!state.ended) stepFullMatch(state);
    const count = state.events.length;
    expect(stepFullMatch(state)).toEqual([]);
    expect(state.events.length).toBe(count);
    expect(state.events.filter((e) => e.type === 'matchEnd')).toHaveLength(1);
    expect(state.events.at(-1)).toMatchObject({ tick: MATCH_TICKS, type: 'matchEnd' });
  });
});

describe('3v3 full match', () => {
  it('completes 40 minutes with consistent 0..N goals and matchEnd', () => {
    const config: FullMatchConfig = {
      seed: 42,
      teams: {
        user: [getPlayer('fotaros'), getPlayer('ggnez'), getPlayer('koukouale')],
        ai: [getPlayer('bekar'), getPlayer('tasos'), getPlayer('mellios')],
      },
    };
    const state = simulateMatch(config);
    expect(state.ended).toBe(true);
    expect(state.tick).toBe(MATCH_TICKS);
    expect(state.players).toHaveLength(6);
    expect(state.score.user).toBeGreaterThanOrEqual(0);
    expect(state.score.ai).toBeGreaterThanOrEqual(0);
    expect(Number.isInteger(state.score.user)).toBe(true);
    expect(Number.isInteger(state.score.ai)).toBe(true);
    const goals = state.events.filter((e) => e.type === 'goal');
    expect(goals.filter((e) => e.team === 'user')).toHaveLength(state.score.user);
    expect(goals.filter((e) => e.team === 'ai')).toHaveLength(state.score.ai);
    const ends = state.events.filter((e) => e.type === 'matchEnd');
    expect(ends).toHaveLength(1);
    expect(ends[0].tick).toBe(MATCH_TICKS);
    expect(state.events.at(-1)).toBe(ends[0]);
    expect(ends[0].team).toBe(state.score.ai > state.score.user ? 'ai' : 'user');
    const totalGoals = state.players.reduce((sum, p) => sum + p.goals, 0);
    expect(totalGoals).toBe(state.score.user + state.score.ai);
    expect(state.luck).toEqual({ user: 1, ai: 1 });
  });
});
