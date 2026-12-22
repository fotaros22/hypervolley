import { BALL_RADIUS, ballAt } from './ball';
import type { Ball, Vec3 } from './ball';
import {
  ATTACK_X,
  GOAL_Y_MAX,
  GOAL_Y_MIN,
  GOAL_Z_MAX,
  GOAL_Z_MIN,
  OOB_X_MAX,
  OOB_X_MIN,
  OOB_Y,
  RESET_X,
  halfOf,
  opponent,
} from './court';
import type { Team } from './court';

export type EventType = 'goal' | 'outOfBounds' | 'possessionExpired' | 'matchEnd';

export interface SimEvent {
  tick: number;
  type: EventType;
  team: Team;
  playerId?: string;
  pos?: Vec3;
}

export const POSSESSION_TICKS = 10 * 60;

export interface GoalHit {
  team: Team;
  pos: Vec3;
}

export function detectGoal(prev: Ball, next: Ball): GoalHit | null {
  for (const team of ['user', 'ai'] as const) {
    const plane = ATTACK_X[team];
    const crossed =
      team === 'user'
        ? prev.x < plane && next.x >= plane
        : prev.x > plane && next.x <= plane;
    if (!crossed) continue;
    const t = (plane - prev.x) / (next.x - prev.x);
    const y = prev.y + (next.y - prev.y) * t;
    const z = prev.z + (next.z - prev.z) * t;
    const inside = y >= GOAL_Y_MIN && y <= GOAL_Y_MAX && z >= GOAL_Z_MIN && z <= GOAL_Z_MAX;
    if (inside) return { team, pos: { x: plane, y, z } };
  }
  return null;
}

export function isOutOfBounds(pos: Vec3): boolean {
  return Math.abs(pos.y) > OOB_Y || pos.x < OOB_X_MIN || pos.x > OOB_X_MAX;
}

export function resetSpot(team: Team): Vec3 {
  return { x: RESET_X[team], y: 0, z: BALL_RADIUS };
}

export function resetBall(team: Team): Ball {
  return ballAt(resetSpot(team));
}

export interface PossessionState {
  tick: number;
  ball: Ball;
  possession: Team;
  possessionTicks: number;
}

export function stepPossession(state: PossessionState): SimEvent | null {
  const half = halfOf(state.ball.x);
  if (half !== state.possession) {
    state.possession = half;
    state.possessionTicks = 0;
    return null;
  }
  state.possessionTicks += 1;
  if (state.possessionTicks < POSSESSION_TICKS) return null;
  const expiredTeam = state.possession;
  const nextTeam = opponent(expiredTeam);
  const event: SimEvent = {
    tick: state.tick,
    type: 'possessionExpired',
    team: expiredTeam,
    pos: resetSpot(nextTeam),
  };
  state.ball = resetBall(nextTeam);
  state.possession = nextTeam;
  state.possessionTicks = 0;
  return event;
}
