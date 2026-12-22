import { BALL_RADIUS, ballAt, createBall } from './ball';
import type { Ball, Vec3 } from './ball';
import { opponent } from './court';
import type { Team } from './court';
import type { PlayerCard, PerkId } from '../data/players';
import type { PerkInstance } from './perks';
import { stepBall } from './physics';
import { mulberry32 } from './rng';
import type { Rng } from './rng';
import { detectGoal, isOutOfBounds, resetBall, stepPossession } from './rules';
import type { EventType } from './rules';

export const MATCH_MINUTES = 40;
export const TICKS_PER_SECOND = 60;
export const MATCH_TICKS = MATCH_MINUTES * 60 * TICKS_PER_SECOND;

export type MatchEventType = EventType | 'shot' | 'save' | 'pass' | 'touch' | 'perkFired';

export interface MatchEvent {
  tick: number;
  type: MatchEventType;
  team: Team;
  playerId?: string;
  pos?: Vec3;
  perkId?: PerkId;
  targetId?: string;
}

export interface MatchState {
  seed: number;
  rng: Rng;
  tick: number;
  ball: Ball;
  possession: Team;
  possessionTicks: number;
  score: Record<Team, number>;
  lastInBounds: Vec3;
  events: MatchEvent[];
  ended: boolean;
}

export type AiState = 'receive' | 'set' | 'shot' | 'pass' | 'defend' | 'reposition';

export interface SimPlayer {
  card: PlayerCard;
  team: Team;
  x: number;
  y: number;
  state: AiState;
  holdTicks: number;
  holdTarget: number;
  cooldown: number;
  shotCooldown: number;
  lastShotX: number;
  lastShotY: number;
  moveTx: number;
  moveTy: number;
  moveTick: number;
  goals: number;
  shots: number;
  saves: number;
  passes: number;
  touches: number;
}

export interface Flight {
  kind: 'shot' | 'pass';
  team: Team;
  by: string;
  targetId?: string;
  tx?: number;
  ty?: number;
  ox?: number;
  oy?: number;
  age: number;
  tried: string[];
}

export type MatchTeams = Record<Team, readonly PlayerCard[]>;

export interface FullMatchState extends MatchState {
  teams: MatchTeams;
  players: SimPlayer[];
  perks: PerkInstance[];
  luck: Record<Team, number>;
  holderIdx: number;
  flight: Flight | null;
  restartTeam: Team | null;
  mustPass: Record<Team, boolean>;
  controlTeam: Team | null;
  controlEpoch: number;
  passPairs: Record<string, number>;
}

export function createMatch(seed: number): MatchState {
  const ball = createBall(3, 0, BALL_RADIUS);
  return {
    seed,
    rng: mulberry32(seed),
    tick: 0,
    ball,
    possession: 'user',
    possessionTicks: 0,
    score: { user: 0, ai: 0 },
    lastInBounds: { x: ball.x, y: ball.y, z: ball.z },
    events: [],
    ended: false,
  };
}

export function formatClock(tick: number): string {
  const seconds = Math.floor(tick / TICKS_PER_SECOND);
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function record(state: MatchState, event: MatchEvent): MatchEvent {
  state.events.push(event);
  return event;
}

function placeBall(state: MatchState, ball: Ball): void {
  state.ball = ball;
  state.lastInBounds = { x: ball.x, y: ball.y, z: ball.z };
}

function restart(state: MatchState, team: Team): void {
  placeBall(state, resetBall(team));
  state.possession = team;
  state.possessionTicks = 0;
}

export function step(state: MatchState): MatchEvent[] {
  if (state.ended) return [];
  state.tick += 1;
  const emitted: MatchEvent[] = [];
  const prev = state.ball;
  const next = stepBall(prev);
  const goal = detectGoal(prev, next);
  if (goal) {
    state.score[goal.team] += 1;
    restart(state, opponent(goal.team));
    emitted.push(record(state, { tick: state.tick, type: 'goal', team: goal.team, pos: goal.pos }));
  } else if (isOutOfBounds(next)) {
    const pos = isOutOfBounds(prev) ? { ...state.lastInBounds } : { x: prev.x, y: prev.y, z: prev.z };
    const team = state.possession;
    placeBall(state, ballAt(pos));
    state.possession = opponent(team);
    state.possessionTicks = 0;
    emitted.push(record(state, { tick: state.tick, type: 'outOfBounds', team, pos }));
  } else {
    placeBall(state, next);
    const expired = stepPossession(state);
    if (expired) {
      state.lastInBounds = { x: state.ball.x, y: state.ball.y, z: state.ball.z };
      emitted.push(record(state, expired));
    }
  }
  if (state.tick >= MATCH_TICKS) {
    state.ended = true;
    // Draws attribute matchEnd to user.
    const winner: Team = state.score.ai > state.score.user ? 'ai' : 'user';
    emitted.push(record(state, { tick: state.tick, type: 'matchEnd', team: winner }));
  }
  return emitted;
}

export { createFullMatch, simulateMatch, stepFullMatch } from './engine';
export type { FullMatchConfig } from './engine';
