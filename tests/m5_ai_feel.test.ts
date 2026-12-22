import { describe, expect, it } from 'vitest';
import { getPlayer } from '../src/data/players';
import { MIN_TEAM_SPACING, PASS_MAX, PASS_MIN } from '../src/sim/aiSpots';
import type { Team } from '../src/sim/court';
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

interface Catch {
  tick: number;
  x: number;
  y: number;
  team: Team;
}

describe('M5 AI feel', () => {
  it('keeps seeds 1, 7, 13, 42 within goal bounds', () => {
    for (const seed of [1, 7, 13, 42]) {
      const state = simulateMatch(twoVtwo(seed));
      expect(state.score.user).toBeGreaterThanOrEqual(2);
      expect(state.score.user).toBeLessThanOrEqual(15);
      expect(state.score.ai).toBeGreaterThanOrEqual(2);
      expect(state.score.ai).toBeLessThanOrEqual(15);
    }
  });

  it('holds 1-2s, passes 2-6m, spaces teammates at 2m and advances deep holders', () => {
    const state = createFullMatch(twoVtwo(42));
    const catches = new Map<string, Catch>();
    const holds: number[] = [];
    const passes: number[] = [];
    const advances: number[] = [];
    let pendingPass: { x: number; y: number } | null = null;
    let minSpacing = Infinity;
    while (!state.ended) {
      const events = stepFullMatch(state);
      for (const ev of events) {
        if ((ev.type === 'touch' || ev.type === 'save') && ev.playerId && ev.pos) {
          catches.set(ev.playerId, { tick: ev.tick, x: ev.pos.x, y: ev.pos.y, team: ev.team });
          if (pendingPass) {
            passes.push(Math.hypot(ev.pos.x - pendingPass.x, ev.pos.y - pendingPass.y));
            pendingPass = null;
          }
        }
        if ((ev.type === 'pass' || ev.type === 'shot') && ev.playerId) {
          const caught = catches.get(ev.playerId);
          if (caught) {
            catches.delete(ev.playerId);
            holds.push(ev.tick - caught.tick);
            const thrower = state.players.find((p) => p.card.id === ev.playerId)!;
            const deep = caught.team === 'user' ? caught.x <= 4 : caught.x >= 8;
            if (deep) {
              advances.push(caught.team === 'user' ? thrower.x - caught.x : caught.x - thrower.x);
            }
          }
          if (ev.type === 'pass' && ev.pos) {
            pendingPass = { x: ev.pos.x, y: ev.pos.y };
          } else {
            pendingPass = null;
          }
        }
        if (pendingPass && (ev.type === 'goal' || ev.type === 'outOfBounds' || ev.type === 'possessionExpired')) {
          pendingPass = null;
        }
      }
      for (let i = 0; i < state.players.length; i++) {
        for (let j = i + 1; j < state.players.length; j++) {
          const a = state.players[i];
          const b = state.players[j];
          if (a.team !== b.team) continue;
          minSpacing = Math.min(minSpacing, Math.hypot(a.x - b.x, a.y - b.y));
        }
      }
    }
    expect(holds.length).toBeGreaterThan(100);
    expect(Math.min(...holds)).toBeGreaterThanOrEqual(60);
    expect(Math.max(...holds)).toBeLessThanOrEqual(120);
    expect(passes.length).toBeGreaterThan(100);
    expect(Math.min(...passes)).toBeGreaterThanOrEqual(PASS_MIN - 1e-6);
    expect(Math.max(...passes)).toBeLessThanOrEqual(PASS_MAX + 1e-6);
    expect(minSpacing).toBeGreaterThanOrEqual(MIN_TEAM_SPACING);
    expect(advances.length).toBeGreaterThan(20);
    expect(Math.min(...advances)).toBeGreaterThan(0.5);
  });

  it('keeps 3v3 teammates at 2m spacing too', () => {
    const state = createFullMatch({
      seed: 13,
      teams: {
        user: [getPlayer('fotaros'), getPlayer('ggnez'), getPlayer('koukouale')],
        ai: [getPlayer('bekar'), getPlayer('tasos'), getPlayer('mellios')],
      },
    });
    let minSpacing = Infinity;
    let minPass = Infinity;
    let maxPass = 0;
    let pendingPass: { x: number; y: number } | null = null;
    while (!state.ended) {
      const events = stepFullMatch(state);
      for (const ev of events) {
        if ((ev.type === 'touch' || ev.type === 'save') && ev.playerId && ev.pos && pendingPass) {
          const d = Math.hypot(ev.pos.x - pendingPass.x, ev.pos.y - pendingPass.y);
          minPass = Math.min(minPass, d);
          maxPass = Math.max(maxPass, d);
          pendingPass = null;
        }
        if (ev.type === 'pass' && ev.playerId && ev.pos) {
          pendingPass = { x: ev.pos.x, y: ev.pos.y };
        }
        if (pendingPass && (ev.type === 'goal' || ev.type === 'outOfBounds' || ev.type === 'possessionExpired' || ev.type === 'shot')) {
          pendingPass = null;
        }
      }
      for (let i = 0; i < state.players.length; i++) {
        for (let j = i + 1; j < state.players.length; j++) {
          const a = state.players[i];
          const b = state.players[j];
          if (a.team !== b.team) continue;
          minSpacing = Math.min(minSpacing, Math.hypot(a.x - b.x, a.y - b.y));
        }
      }
    }
    expect(minSpacing).toBeGreaterThanOrEqual(MIN_TEAM_SPACING);
    expect(minPass).toBeGreaterThanOrEqual(PASS_MIN - 1e-6);
    expect(maxPass).toBeLessThanOrEqual(PASS_MAX + 1e-6);
  });
});
