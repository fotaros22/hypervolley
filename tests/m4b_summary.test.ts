import { describe, expect, it } from 'vitest';
import { getPlayer } from '../src/data/players';
import { buildSummaryRows, playerRating } from '../src/ui/matchStats';
import { runMatch } from '../src/ui/runMatch';
import type { MatchResult } from '../src/ui/runMatch';

const fotaros = getPlayer('fotaros');
const ggnez = getPlayer('ggnez');
const bekar = getPlayer('bekar');
const tasos = getPlayer('tasos');

describe('match summary stats', () => {
  it('computes rating with clamp and assists from pass then teammate goal in possession', () => {
    expect(playerRating(0, 0, 0)).toBe(5);
    expect(playerRating(2, 1, 5)).toBeCloseTo(8.5, 9);
    expect(playerRating(10, 10, 10)).toBe(10);
    expect(playerRating(-10, -10, -10)).toBe(3);
    const result: MatchResult = {
      seed: 1,
      mode: '2v2',
      userTeam: [fotaros, ggnez],
      aiTeam: [bekar, tasos],
      score: { user: 2, ai: 3 },
      events: [
        { tick: 1, type: 'pass', team: 'user', playerId: 'fotaros' },
        { tick: 2, type: 'touch', team: 'user', playerId: 'ggnez' },
        { tick: 3, type: 'goal', team: 'user', playerId: 'ggnez' },
        { tick: 10, type: 'pass', team: 'user', playerId: 'ggnez' },
        { tick: 11, type: 'outOfBounds', team: 'user' },
        { tick: 12, type: 'goal', team: 'user', playerId: 'fotaros' },
        { tick: 20, type: 'pass', team: 'ai', playerId: 'bekar' },
        { tick: 21, type: 'goal', team: 'ai', playerId: 'tasos' },
        { tick: 30, type: 'save', team: 'ai', playerId: 'tasos' },
        { tick: 40, type: 'pass', team: 'ai', playerId: 'tasos' },
        { tick: 41, type: 'touch', team: 'ai', playerId: 'bekar' },
        { tick: 42, type: 'goal', team: 'ai', playerId: 'bekar' },
        { tick: 50, type: 'goal', team: 'ai', playerId: 'bekar' },
      ],
    };
    const rows = buildSummaryRows(result);
    expect(rows.map((row) => ({ id: row.id, team: row.team }))).toEqual([
      { id: fotaros.id, team: 'user' },
      { id: ggnez.id, team: 'user' },
      { id: bekar.id, team: 'ai' },
      { id: tasos.id, team: 'ai' },
    ]);
    const byId = new Map(rows.map((row) => [row.id, row]));
    expect(byId.get(fotaros.id)).toMatchObject({ goals: 1, assists: 1, saves: 0 });
    expect(byId.get(fotaros.id)!.rating).toBeCloseTo(6.5, 9);
    expect(byId.get(ggnez.id)).toMatchObject({ goals: 1, assists: 0, saves: 0 });
    expect(byId.get(ggnez.id)!.rating).toBeCloseTo(6, 9);
    expect(byId.get(bekar.id)).toMatchObject({ goals: 2, assists: 1, saves: 0 });
    expect(byId.get(bekar.id)!.rating).toBeCloseTo(7.5, 9);
    expect(byId.get(tasos.id)).toMatchObject({ goals: 1, assists: 1, saves: 1 });
    expect(byId.get(tasos.id)!.rating).toBeCloseTo(6.7, 9);
  });

  it('runs runMatch with seed, mode and drafted teams and produces rows for all players', () => {
    const result = runMatch(42, '2v2', [fotaros, ggnez], [bekar, tasos]);
    expect(result.seed).toBe(42);
    expect(result.mode).toBe('2v2');
    expect(result.score).toEqual({ user: 7, ai: 5 });
    expect(result.events.length).toBeGreaterThan(0);
    const rows = buildSummaryRows(result);
    expect(rows).toHaveLength(4);
    for (const row of rows) {
      expect(row.rating).toBeGreaterThanOrEqual(3);
      expect(row.rating).toBeLessThanOrEqual(10);
    }
  });
});
