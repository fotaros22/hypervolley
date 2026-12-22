import { halfOf } from './court';
import type { Team } from './court';
import { PASS_MIN, rollHoldTarget } from './aiSpots';
import { attrNoNoise, effectiveAttr, reachRadius, touchHeight } from './ratings';
import type { FullMatchState, MatchEvent, SimPlayer } from './match';

const MAX_FLIGHT_TICKS = 180;
const MAX_SAVE_CHANCE = 0.8;
const POWER_SAVE_PENALTY = 0.15;
const MIN_SAVE_CHANCE = 0.05;

function inReach(state: FullMatchState, p: SimPlayer): boolean {
  const ball = state.ball;
  if (p.cooldown > 0) return false;
  if (Math.hypot(ball.x - p.x, ball.y - p.y) > reachRadius(p.card, state)) return false;
  return ball.z <= touchHeight(p.card, state);
}

function catchBall(state: FullMatchState, idx: number, type: 'touch' | 'save'): MatchEvent {
  const p = state.players[idx];
  state.holderIdx = idx;
  state.flight = null;
  state.restartTeam = null;
  p.holdTicks = 0;
  p.holdTarget = rollHoldTarget(state.rng);
  p.state = 'set';
  p.cooldown = 0;
  p.touches++;
  if (type === 'save') {
    p.saves++;
    state.mustPass[p.team] = true;
  }
  const pos = type === 'save' ? { x: state.ball.x, y: state.ball.y, z: state.ball.z } : { x: p.x, y: p.y, z: state.ball.z };
  return { tick: state.tick, type, team: p.team, playerId: p.card.id, pos };
}

function nearestEligible(state: FullMatchState, team: Team | null): number {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (team && p.team !== team) continue;
    if (!inReach(state, p)) continue;
    const d = Math.hypot(state.ball.x - p.x, state.ball.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

export function resolveBall(state: FullMatchState): MatchEvent[] {
  if (state.flight) {
    state.flight.age++;
    if (state.flight.age > MAX_FLIGHT_TICKS) state.flight = null;
  }
  if (state.restartTeam) {
    const idx = nearestEligible(state, state.restartTeam);
    return idx >= 0 ? [catchBall(state, idx, 'touch')] : [];
  }
  const f = state.flight;
  if (f?.kind === 'shot') {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.team === f.team || f.tried.includes(p.card.id) || !inReach(state, p)) continue;
      const d = Math.hypot(state.ball.x - p.x, state.ball.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) return [];
    f.tried.push(state.players[best].card.id);
    const keeper = state.players[best];
    const shooter = state.players.find((p) => p.card.id === f.by);
    let chance = Math.min(MAX_SAVE_CHANCE, effectiveAttr(keeper.card, 'reflexes', state) / 100);
    if (
      shooter &&
      attrNoNoise(shooter.card, 'powershot', state) > attrNoNoise(keeper.card, 'reach', state)
    ) {
      chance -= POWER_SAVE_PENALTY;
    }
    chance = Math.max(MIN_SAVE_CHANCE, Math.min(1, chance));
    if (state.rng() < chance) return [catchBall(state, best, 'save')];
    for (const p of state.players) {
      if (p.team !== f.team && !f.tried.includes(p.card.id)) f.tried.push(p.card.id);
    }
    return [];
  }
  if (f?.kind === 'pass') {
    const targetIdx = state.players.findIndex((p) => p.card.id === f.targetId);
    if (targetIdx >= 0 && inReach(state, state.players[targetIdx])) {
      return [catchBall(state, targetIdx, 'touch')];
    }
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (i === targetIdx || p.team === f.team || f.tried.includes(p.card.id) || !inReach(state, p)) continue;
      if (halfOf(state.ball.x) !== p.team) continue;
      if (Math.hypot(state.ball.x - (f.ox ?? state.ball.x), state.ball.y - (f.oy ?? state.ball.y)) < PASS_MIN) continue;
      f.tried.push(p.card.id);
      const chance = Math.min(1, (effectiveAttr(p.card, 'reflexes', state) / 100) * 0.6);
      if (state.rng() < chance) return [catchBall(state, i, 'touch')];
    }
    return [];
  }
  const idx = nearestEligible(state, null);
  return idx >= 0 ? [catchBall(state, idx, 'touch')] : [];
}
