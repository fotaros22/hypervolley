import { describe, expect, it } from 'vitest';
import { getPlayer } from '../src/data/players';
import { PASS_MIN } from '../src/sim/aiSpots';
import { createFullMatch, simulateMatch, stepFullMatch } from '../src/sim/match';
import type { FullMatchConfig } from '../src/sim/match';

function twoVtwo(seed: number): FullMatchConfig {
  return {
    seed,
    teams: {
      user: [getPlayer('fotaros'), getPlayer('ggnez')],
      ai: [getPlayer('bekar'), getPlayer('tasos')],
    },
  };
}

function threeVthree(seed: number): FullMatchConfig {
  return {
    seed,
    teams: {
      user: [getPlayer('fotaros'), getPlayer('ggnez'), getPlayer('koukouale')],
      ai: [getPlayer('bekar'), getPlayer('tasos'), getPlayer('mellios')],
    },
  };
}

describe('M6 AI feel', () => {
  it('never repeats a pass pair within 5 seconds', () => {
    const state = simulateMatch(twoVtwo(42));
    const lastByPair = new Map<string, number>();
    let passes = 0;
    for (const ev of state.events) {
      if (ev.type !== 'pass' || !ev.playerId || !ev.targetId) continue;
      passes++;
      const pair = [ev.playerId, ev.targetId].sort().join('|');
      const prev = lastByPair.get(pair);
      if (prev !== undefined) expect(ev.tick - prev).toBeGreaterThanOrEqual(300);
      lastByPair.set(pair, ev.tick);
    }
    expect(passes).toBeGreaterThan(100);
  });

  it('never changes a player move target more than once per 2 seconds', () => {
    const state = createFullMatch(twoVtwo(42));
    const targets = new Map<string, { x: number; y: number; tick: number }>();
    let changes = 0;
    const sample = (tick: number) => {
      for (const p of state.players) {
        const prev = targets.get(p.card.id);
        if (!prev) {
          targets.set(p.card.id, { x: p.moveTx, y: p.moveTy, tick: p.moveTick });
          continue;
        }
        if (Math.abs(prev.x - p.moveTx) > 1e-9 || Math.abs(prev.y - p.moveTy) > 1e-9) {
          expect(tick - prev.tick).toBeGreaterThanOrEqual(120);
          changes++;
          targets.set(p.card.id, { x: p.moveTx, y: p.moveTy, tick });
        }
      }
    };
    sample(0);
    while (!state.ended) {
      stepFullMatch(state);
      sample(state.tick);
    }
    expect(changes).toBeGreaterThan(10);
  });

  it('keeps every pass origin at least 2 m from its next touch', () => {
    const cases: FullMatchConfig[] = [twoVtwo(42), threeVthree(13)];
    for (const config of cases) {
      const state = createFullMatch(config);
      let pending: { x: number; y: number } | null = null;
      let checked = 0;
      while (!state.ended) {
        const events = stepFullMatch(state);
        for (const ev of events) {
          if (pending && (ev.type === 'touch' || ev.type === 'save') && ev.pos) {
            expect(Math.hypot(ev.pos.x - pending.x, ev.pos.y - pending.y)).toBeGreaterThanOrEqual(PASS_MIN - 1e-6);
            pending = null;
            checked++;
          } else if (pending && (ev.type === 'pass' || ev.type === 'shot' || ev.type === 'goal' || ev.type === 'outOfBounds' || ev.type === 'possessionExpired')) {
            pending = null;
          }
          if (ev.type === 'pass' && ev.pos) pending = { x: ev.pos.x, y: ev.pos.y };
        }
      }
      expect(checked).toBeGreaterThan(100);
    }
  });

  it('produces byte-identical event logs for the same seed', () => {
    const run = () => JSON.stringify(simulateMatch(twoVtwo(42)).events);
    const first = run();
    const second = run();
    expect(second).toBe(first);
    expect(first.length).toBeGreaterThan(1000);
  });
});
