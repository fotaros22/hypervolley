import { HALF_X } from './court';
import type { Team } from './court';
import type { SimPlayer } from './match';

export const HOLD_MIN_TICKS = 60;
export const HOLD_MAX_TICKS = 100;
export const PASS_MIN = 2;
export const PASS_MAX = 6;
export const MIN_TEAM_SPACING = 2;
export const Y_LIMIT = 3.4;

export interface Spot {
  x: number;
  y: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function clampToHalf(team: Team, x: number, y: number): Spot {
  const cx = team === 'user' ? clamp(x, 0, HALF_X - 0.01) : clamp(x, HALF_X, 12);
  return { x: cx, y: clamp(y, -Y_LIMIT, Y_LIMIT) };
}

export function keeperSpot(team: Team, ownGoalX: number, ballY: number): Spot {
  return clampToHalf(team, ownGoalX + (team === 'user' ? 0.9 : -0.9), clamp(ballY * 0.45, -1.5, 1.5));
}

export function homeSpot(team: Team, idx: number, size: number): Spot {
  if (size === 1) return { x: team === 'user' ? 4 : 8, y: 0 };
  const x = team === 'user' ? (idx === 0 ? 1.2 : 4.3) : (idx === 0 ? 10.8 : 7.7);
  const y = size >= 3 ? (idx === 1 ? -1.8 : idx === 2 ? 1.8 : 0) : 0;
  return { x, y };
}

export function shotSpot(p: SimPlayer): Spot {
  const lane = ((p.shots % 5) - 2) * 0.45;
  return { x: p.team === 'user' ? 5.75 : 6.25, y: lane };
}

export function rollHoldTarget(rng: () => number): number {
  return HOLD_MIN_TICKS + Math.floor(rng() * (HOLD_MAX_TICKS - HOLD_MIN_TICKS + 1));
}

export function supportSpot(
  team: Team,
  teamIdx: number,
  size: number,
  holderIdx: number,
  holderY: number,
): Spot {
  const x = team === 'user' ? 5.2 : 6.8;
  const side = holderY < 0 ? -1 : 1;
  if (size <= 1) return clampToHalf(team, x, 0);
  if (size === 2) return clampToHalf(team, x, -side * 2.6);
  const mateRank = teamIdx < holderIdx ? teamIdx : teamIdx - 1;
  const y = mateRank === 0 ? -side * 2.6 : side * 3.2;
  return clampToHalf(team, x, y);
}

const SPACING_EPS = 1e-3;

function nearestValidSpot(team: Team, mates: readonly Spot[], from: Spot): Spot | null {
  let best: Spot | null = null;
  let bestScore = Infinity;
  for (let k = 0; k < 48; k++) {
    const ang = (k * Math.PI) / 24;
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    for (const q of mates) {
      const c = clampToHalf(team, q.x + ux * (MIN_TEAM_SPACING + SPACING_EPS), q.y + uy * (MIN_TEAM_SPACING + SPACING_EPS));
      if (mates.some((m) => Math.hypot(c.x - m.x, c.y - m.y) < MIN_TEAM_SPACING)) continue;
      const score = Math.hypot(c.x - from.x, c.y - from.y);
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
  }
  return best;
}

export function separateFromMates(
  team: Team,
  selfIdx: number,
  players: readonly SimPlayer[],
  desired: Spot,
): Spot {
  const mates: Spot[] = [];
  for (let i = 0; i < players.length; i++) {
    if (i === selfIdx || players[i].team !== team) continue;
    mates.push({ x: players[i].x, y: players[i].y });
  }
  if (mates.length === 0) return clampToHalf(team, desired.x, desired.y);
  let cur = clampToHalf(team, desired.x, desired.y);
  const radius = MIN_TEAM_SPACING + SPACING_EPS;
  for (let pass = 0; pass < 24; pass++) {
    let moved = false;
    for (const q of mates) {
      const dx = cur.x - q.x;
      const dy = cur.y - q.y;
      const d = Math.hypot(dx, dy);
      if (d >= radius) continue;
      const ux = d > 1e-9 ? dx / d : 0;
      const uy = d > 1e-9 ? dy / d : 1;
      cur = clampToHalf(team, q.x + ux * radius, q.y + uy * radius);
      moved = true;
    }
    if (!moved) break;
  }
  if (mates.some((m) => Math.hypot(cur.x - m.x, cur.y - m.y) < MIN_TEAM_SPACING)) {
    const fallback = nearestValidSpot(team, mates, cur);
    if (fallback) cur = fallback;
  }
  return cur;
}
