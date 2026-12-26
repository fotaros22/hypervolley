import type { PlayerCard } from '../data/players';
import type { Team } from '../sim/court';
import type { MatchResult } from './runMatch';

export interface PlayerSummaryRow {
  id: string;
  nickname: string;
  number: number;
  team: Team;
  goals: number;
  assists: number;
  saves: number;
  rating: number;
}

export function playerRating(goals: number, assists: number, saves: number): number {
  const raw = 5 + goals * 1.0 + assists * 0.5 + saves * 0.2;
  return Math.max(3, Math.min(10, raw));
}

export function pickTopPerformer(rows: readonly PlayerSummaryRow[]): PlayerSummaryRow {
  const sorted = [...rows].sort((a, b) => {
    if (b.goals !== a.goals) return b.goals - a.goals;
    if (b.rating !== a.rating) return b.rating - a.rating;
    return a.nickname.localeCompare(b.nickname);
  });
  return sorted[0];
}

export function formatTopPerformer(
  row: PlayerSummaryRow,
  labels?: { user: string; ai: string },
): string {
  const team = labels ? (row.team === 'user' ? labels.user : labels.ai) : row.team;
  return `Top performer: ${row.nickname} (${team}) — ${row.goals}G ${row.assists}A ${row.saves}S, rating ${row.rating.toFixed(1)}`;
}

interface Tally {
  goals: number;
  assists: number;
  saves: number;
}

export function buildSummaryRows(result: MatchResult): PlayerSummaryRow[] {
  const tallies = new Map<string, Tally>();
  const register = (card: PlayerCard) => {
    tallies.set(card.id, { goals: 0, assists: 0, saves: 0 });
  };
  result.userTeam.forEach(register);
  result.aiTeam.forEach(register);
  let lastPass: { team: Team; playerId: string } | null = null;
  for (const event of result.events) {
    if (event.type === 'pass') {
      lastPass = event.playerId ? { team: event.team, playerId: event.playerId } : null;
      continue;
    }
    if (event.type === 'goal') {
      if (event.playerId) {
        const scorer = tallies.get(event.playerId);
        if (scorer) scorer.goals++;
        if (lastPass && lastPass.team === event.team && lastPass.playerId !== event.playerId) {
          const passer = tallies.get(lastPass.playerId);
          if (passer) passer.assists++;
        }
      }
      lastPass = null;
      continue;
    }
    if (event.type === 'save') {
      if (event.playerId) {
        const keeper = tallies.get(event.playerId);
        if (keeper) keeper.saves++;
      }
      lastPass = null;
      continue;
    }
    if (event.type === 'outOfBounds' || event.type === 'possessionExpired' || event.type === 'matchEnd') {
      lastPass = null;
      continue;
    }
    if (event.type === 'touch' && lastPass && event.team !== lastPass.team) lastPass = null;
  }
  const makeRow = (card: PlayerCard, team: Team): PlayerSummaryRow => {
    const tally = tallies.get(card.id)!;
    return {
      id: card.id,
      nickname: card.nickname,
      number: card.number,
      team,
      goals: tally.goals,
      assists: tally.assists,
      saves: tally.saves,
      rating: playerRating(tally.goals, tally.assists, tally.saves),
    };
  };
  return [
    ...result.userTeam.map((card) => makeRow(card, 'user')),
    ...result.aiTeam.map((card) => makeRow(card, 'ai')),
  ];
}
