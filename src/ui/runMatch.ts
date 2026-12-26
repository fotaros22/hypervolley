import type { PlayerCard } from '../data/players';
import type { Mode } from '../draft/aiPick';
import type { Team } from '../sim/court';
import { simulateMatch } from '../sim/match';
import type { MatchEvent } from '../sim/match';

export interface TeamLabels {
  user: string;
  ai: string;
}

export interface MatchResult {
  seed: number;
  mode: Mode;
  events: readonly MatchEvent[];
  userTeam: readonly PlayerCard[];
  aiTeam: readonly PlayerCard[];
  score: Record<Team, number>;
  labels?: TeamLabels;
}

export function runMatch(
  seed: number,
  mode: Mode,
  userTeam: readonly PlayerCard[],
  aiTeam: readonly PlayerCard[],
  labels?: TeamLabels,
): MatchResult {
  const state = simulateMatch({ seed, teams: { user: userTeam, ai: aiTeam } });
  return {
    seed,
    mode,
    events: state.events,
    userTeam: [...userTeam],
    aiTeam: [...aiTeam],
    score: { ...state.score },
    ...(labels ? { labels } : {}),
  };
}
