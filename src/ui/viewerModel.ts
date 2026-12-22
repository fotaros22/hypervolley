import type { PlayerCard } from '../data/players';
import { BALL_RADIUS } from '../sim/ball';
import { halfOf, opponent } from '../sim/court';
import type { Team } from '../sim/court';
import { MATCH_TICKS, TICKS_PER_SECOND } from '../sim/match';
import type { MatchEvent } from '../sim/match';
import type { MatchResult } from './runMatch';
import { sampleKeyframes } from './viewerInterp';
import type { Keyframe, Vec3 } from './viewerInterp';

export const POSSESSION_SECONDS = 10;

export interface PlayerModel {
  id: string;
  number: number;
  team: Team;
  track: Keyframe[];
}

export interface GoalMark {
  tick: number;
  team: Team;
}

export interface PossessionSegment {
  start: number;
  team: Team;
}

export interface ViewerModel {
  events: readonly MatchEvent[];
  ballTrack: Keyframe[];
  players: PlayerModel[];
  goals: GoalMark[];
  possession: PossessionSegment[];
  endTick: number;
}

export interface SnapshotPlayer {
  id: string;
  number: number;
  team: Team;
  x: number;
  y: number;
}

export interface ViewerSnapshot {
  tick: number;
  score: Record<Team, number>;
  ball: Vec3;
  players: SnapshotPlayer[];
  possession: { team: Team; remaining: number };
}

const PLAYER_EVENTS = new Set<MatchEvent['type']>(['touch', 'pass', 'shot']);
const RESET_EVENTS = new Set<MatchEvent['type']>(['goal', 'outOfBounds', 'possessionExpired']);

function backThird(team: Team, index: number, size: number): Keyframe {
  return {
    tick: 0,
    x: team === 'user' ? 2 : 10,
    y: (index - (size - 1) / 2) * 1.4,
    z: 1.15,
  };
}

function addFrame(track: Keyframe[], tick: number, pos: Vec3): void {
  const last = track[track.length - 1];
  if (last && last.tick === tick) {
    last.x = pos.x;
    last.y = pos.y;
    last.z = pos.z;
    return;
  }
  track.push({ tick, x: pos.x, y: pos.y, z: pos.z });
}

function buildPlayers(result: MatchResult): PlayerModel[] {
  const players: PlayerModel[] = [];
  const addTeam = (team: Team, cards: readonly PlayerCard[]) => {
    cards.forEach((card, index) => {
      players.push({
        id: card.id,
        number: card.number,
        team,
        track: [backThird(team, index, cards.length)],
      });
    });
  };
  addTeam('user', result.userTeam);
  addTeam('ai', result.aiTeam);
  return players;
}

function buildPossession(
  ballTrack: readonly Keyframe[],
  resets: ReadonlyMap<number, Team>,
  endTick: number,
): PossessionSegment[] {
  const segments: PossessionSegment[] = [{ start: 0, team: halfOf(ballTrack[0].x) }];
  for (let tick = 1; tick <= endTick; tick++) {
    const reset = resets.get(tick);
    if (reset !== undefined) {
      const last = segments[segments.length - 1];
      if (last.start === tick) last.team = reset;
      else segments.push({ start: tick, team: reset });
      continue;
    }
    const team = halfOf(sampleKeyframes(ballTrack, tick).x);
    if (team !== segments[segments.length - 1].team) segments.push({ start: tick, team });
  }
  return segments;
}

export function buildViewerModel(result: MatchResult): ViewerModel {
  const events = result.events;
  const players = buildPlayers(result);
  const byId = new Map(players.map((player) => [player.id, player]));
  const ballTrack: Keyframe[] = [{ tick: 0, x: 6, y: 0, z: BALL_RADIUS }];
  const goals: GoalMark[] = [];
  const resets = new Map<number, Team>();
  let endTick = MATCH_TICKS;
  for (const event of events) {
    if (event.pos) addFrame(ballTrack, event.tick, event.pos);
    if (event.type === 'goal') goals.push({ tick: event.tick, team: event.team });
    if (event.type === 'matchEnd') endTick = event.tick;
    if (RESET_EVENTS.has(event.type)) resets.set(event.tick, opponent(event.team));
    if (event.pos && event.playerId && PLAYER_EVENTS.has(event.type)) {
      const player = byId.get(event.playerId);
      if (player) addFrame(player.track, event.tick, event.pos);
    }
  }
  goals.sort((a, b) => a.tick - b.tick);
  return {
    events,
    ballTrack,
    players,
    goals,
    possession: buildPossession(ballTrack, resets, endTick),
    endTick,
  };
}

export function possessionAt(
  model: ViewerModel,
  tick: number,
): { team: Team; remaining: number } {
  const target = Math.max(0, Math.min(model.endTick, tick));
  const segments = model.possession;
  let lo = 0;
  let hi = segments.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (segments[mid].start <= target) lo = mid;
    else hi = mid - 1;
  }
  const segment = segments[lo];
  const elapsed = (target - segment.start) / TICKS_PER_SECOND;
  return { team: segment.team, remaining: Math.max(0, POSSESSION_SECONDS - elapsed) };
}

export function getSnapshot(model: ViewerModel, tick: number): ViewerSnapshot {
  const target = Math.max(0, Math.min(model.endTick, tick));
  const score: Record<Team, number> = { user: 0, ai: 0 };
  for (const goal of model.goals) {
    if (goal.tick > target) break;
    score[goal.team]++;
  }
  const players = model.players.map((player) => {
    const pos = sampleKeyframes(player.track, target);
    return { id: player.id, number: player.number, team: player.team, x: pos.x, y: pos.y };
  });
  return {
    tick: target,
    score,
    ball: sampleKeyframes(model.ballTrack, target),
    players,
    possession: possessionAt(model, target),
  };
}
