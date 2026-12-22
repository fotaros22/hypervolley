import { clampToHalf } from './aiSpots';
import type { Spot } from './aiSpots';
import type { Team } from './court';
import type { FullMatchState, SimPlayer } from './match';

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function hash01(seed: number, idx: number, epoch: number, slot: number): number {
  let h = (seed ^ Math.imul(idx + 1, 374761393) ^ Math.imul(epoch, 668265263) ^ Math.imul(slot, 2246822519)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function teamRank(state: FullMatchState, idx: number): number {
  const p = state.players[idx];
  const bx = state.holderIdx >= 0 ? state.players[state.holderIdx].x : state.ball.x;
  const by = state.holderIdx >= 0 ? state.players[state.holderIdx].y : state.ball.y;
  const dP = dist(p.x, p.y, bx, by);
  let rank = 0;
  for (let i = 0; i < state.players.length; i++) {
    const q = state.players[i];
    if (i === idx || q.team !== p.team) continue;
    const dQ = dist(q.x, q.y, bx, by);
    if (dQ < dP - 1e-9 || (Math.abs(dQ - dP) <= 1e-9 && i < idx)) rank++;
  }
  return rank;
}

export function hasCloserTeammate(state: FullMatchState, team: Team, q: SimPlayer): boolean {
  const dq = dist(q.x, q.y, state.ball.x, state.ball.y);
  return state.players.some((r) => r !== q && r.team === team && dist(r.x, r.y, state.ball.x, state.ball.y) < dq);
}

export function isMarked(state: FullMatchState, q: SimPlayer): boolean {
  return state.players.some((r) => r.team !== q.team && dist(r.x, r.y, q.x, q.y) < 1);
}

export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function repeatedPair(state: FullMatchState, p: SimPlayer, q: SimPlayer): boolean {
  const last = state.passPairs[pairKey(p.card.id, q.card.id)];
  return last !== undefined && state.tick - last < 300;
}

export function phaseTarget(state: FullMatchState, p: SimPlayer, idx: number): Spot {
  const attack = state.controlTeam === p.team, t = p.team;
  const xLo = attack ? (t === 'user' ? 4.5 : 6.5) : t === 'user' ? 2 : 9;
  const xHi = attack ? (t === 'user' ? 5.5 : 7.5) : t === 'user' ? 3 : 10;
  const hx = hash01(state.seed, idx, state.controlEpoch, 1);
  const hy = hash01(state.seed, idx, state.controlEpoch, 2);
  const ho = hash01(state.seed, idx, state.controlEpoch, 3);
  return clampToHalf(t, xLo + (xHi - xLo) * hx, -3.5 + hy * 7 + (ho * 2 - 1));
}
