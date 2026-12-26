import type { PlayerCard } from '../data/players';
import type { Team } from '../sim/court';
import { formatClock } from '../sim/match';
import type { MatchEvent } from '../sim/match';
import type { MatchResult } from './runMatch';

export interface CommentaryLine {
  tick: number;
  text: string;
}

export const CLOSE_SAVE_DISTANCE = 0.5;

function ownGoalX(team: Team): number {
  return team === 'user' ? 0 : 12;
}

function isCloseSave(event: MatchEvent): boolean {
  if (event.type !== 'save' || !event.pos) return false;
  return Math.hypot(event.pos.x - ownGoalX(event.team), event.pos.y) <= CLOSE_SAVE_DISTANCE;
}

export function buildCommentary(result: MatchResult): CommentaryLine[] {
  const names = new Map<string, string>();
  const cards: readonly PlayerCard[] = [...result.userTeam, ...result.aiTeam];
  for (const card of cards) names.set(card.id, card.nickname);
  const nameOf = (playerId?: string): string => {
    if (!playerId) return 'unknown';
    return names.get(playerId) ?? playerId;
  };
  const labels = result.labels ?? { user: 'user', ai: 'ai' };
  const lines: CommentaryLine[] = [];
  let user = 0;
  let ai = 0;
  for (const event of result.events) {
    const clock = formatClock(event.tick);
    if (event.type === 'goal') {
      if (event.team === 'user') user++;
      else ai++;
      lines.push({
        tick: event.tick,
        text: `${clock}  ${nameOf(event.playerId)} scores for ${event.team === 'user' ? labels.user : labels.ai} (${user}-${ai})`,
      });
      continue;
    }
    if (isCloseSave(event)) {
      lines.push({
        tick: event.tick,
        text: `${clock}  ${nameOf(event.playerId)} saves a close one`,
      });
    }
  }
  return lines;
}

export function visibleCommentary(lines: readonly CommentaryLine[], cursor: number): CommentaryLine[] {
  let count = 0;
  while (count < lines.length && lines[count].tick <= cursor) count++;
  return lines.slice(0, count);
}
