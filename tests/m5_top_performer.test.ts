import { describe, expect, it } from 'vitest';
import { formatTopPerformer, pickTopPerformer } from '../src/ui/matchStats';
import type { PlayerSummaryRow } from '../src/ui/matchStats';

function row(
  nickname: string,
  team: PlayerSummaryRow['team'],
  goals: number,
  rating: number,
): PlayerSummaryRow {
  return { id: nickname, nickname, number: 1, team, goals, assists: 0, saves: 0, rating };
}

describe('M5 top performer line', () => {
  it('picks most goals, breaks ties by rating then nickname', () => {
    expect(pickTopPerformer([row('beta', 'user', 3, 6), row('alpha', 'ai', 2, 9)]).nickname).toBe('beta');
    expect(pickTopPerformer([row('beta', 'user', 2, 7), row('alpha', 'ai', 2, 9)]).nickname).toBe('alpha');
    expect(pickTopPerformer([row('zeta', 'user', 2, 8), row('alpha', 'ai', 2, 8)]).nickname).toBe('alpha');
  });

  it('formats the summary line exactly above the table', () => {
    expect(formatTopPerformer({ ...row('fotaros', 'user', 3, 8.5), assists: 1, saves: 0 })).toBe(
      'Top performer: fotaros (user) — 3G 1A 0S, rating 8.5',
    );
    expect(formatTopPerformer(row('bekar', 'ai', 0, 8))).toBe(
      'Top performer: bekar (ai) — 0G 0A 0S, rating 8.0',
    );
  });
});
