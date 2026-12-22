import { ATTACK_X, opponent } from './court';
import { GRAVITY } from './physics';
import { maxThrowSpeed, passSpread, shotSpread } from './ratings';
import type { FullMatchState, MatchEvent, SimPlayer } from './match';

export const HANDS_Z = 1.15;
export const THROW_COOLDOWN = 18;
export const SHOT_COOLDOWN_TICKS = 4 * 60;

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function shoot(state: FullMatchState, p: SimPlayer): MatchEvent {
  const speed = maxThrowSpeed(p.card, state);
  // Wide spread keeps the faster 1-2s hold cadence from producing runaway scorelines.
  const outnumbered = state.teams[p.team].length > state.teams[opponent(p.team)].length;
  const spread = shotSpread(p.card, state) * (outnumbered ? 8 : 2);
  const goalX = ATTACK_X[p.team];
  const same = p.shots > 0 && Math.hypot(p.x - p.lastShotX, p.y - p.lastShotY) <= 0.3;
  let aimY = (state.rng() * 2 - 1) * 0.95;
  if (same) aimY += (state.rng() < 0.5 ? -0.8 : 0.8);
  const aimZ = 1.4 + state.rng() * 0.35;
  const angle = Math.atan2(aimY - p.y, goalX - p.x) + (state.rng() * 2 - 1) * spread;
  const t = Math.max(0.05, dist(p.x, p.y, goalX, aimY) / speed);
  const vz = (aimZ - HANDS_Z) / t + 0.5 * GRAVITY * t;
  state.ball = { x: p.x, y: p.y, z: HANDS_Z, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, vz };
  state.holderIdx = -1;
  state.flight = { kind: 'shot', team: p.team, by: p.card.id, age: 0, tried: [] };
  p.state = 'shot';
  p.lastShotX = p.x;
  p.lastShotY = p.y;
  p.shots++;
  p.holdTicks = 0;
  p.cooldown = THROW_COOLDOWN;
  p.shotCooldown = SHOT_COOLDOWN_TICKS;
  return { tick: state.tick, type: 'shot', team: p.team, playerId: p.card.id, pos: { x: p.x, y: p.y, z: HANDS_Z } };
}

export function passBall(state: FullMatchState, p: SimPlayer, mate: SimPlayer): MatchEvent {
  const speed = Math.max(8, maxThrowSpeed(p.card, state) * 0.7);
  const spread = passSpread(p.card, state);
  const angle = Math.atan2(mate.y - p.y, mate.x - p.x) + (state.rng() * 2 - 1) * spread;
  const t = Math.max(0.08, dist(p.x, p.y, mate.x, mate.y) / speed);
  const vz = (1 - HANDS_Z) / t + 0.5 * GRAVITY * t;
  state.ball = { x: p.x, y: p.y, z: HANDS_Z, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, vz };
  state.holderIdx = -1;
  state.flight = { kind: 'pass', team: p.team, by: p.card.id, targetId: mate.card.id, tx: mate.x, ty: mate.y, ox: p.x, oy: p.y, age: 0, tried: [] };
  state.mustPass[p.team] = false;
  p.state = 'pass';
  p.passes++;
  p.holdTicks = 0;
  p.cooldown = THROW_COOLDOWN;
  return { tick: state.tick, type: 'pass', team: p.team, playerId: p.card.id, targetId: mate.card.id, pos: { x: p.x, y: p.y, z: HANDS_Z } };
}
