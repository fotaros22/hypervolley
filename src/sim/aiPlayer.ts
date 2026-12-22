import { ATTACK_X, opponent } from './court';
import { FIXED_DT } from './physics';
import { moveSpeed } from './ratings';
import { passBall, shoot } from './actions';
import { resetBall, resetSpot } from './rules';
import type { FullMatchState, MatchEvent, SimPlayer } from './match';
import { PASS_MAX, PASS_MIN, MIN_TEAM_SPACING, clampToHalf, homeSpot, keeperSpot, separateFromMates, shotSpot } from './aiSpots';
import type { Spot } from './aiSpots';
import { hasCloserTeammate, isMarked, pairKey, phaseTarget, repeatedPair, teamRank } from './aiTargets';

export const SHOT_RANGE = 9, SHOOT_CHANCE = 0.026;
export const STALL_GRACE_TICKS = 20;
export const TARGET_HYSTERESIS = 0.5, TARGET_LOCK_TICKS = 120;
export { homeSpot, shotSpot };

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function canShoot(p: SimPlayer, state: FullMatchState): boolean {
  const goalX = ATTACK_X[p.team];
  if (dist(p.x, p.y, goalX, 0) >= SHOT_RANGE) return false;
  const dx = goalX - p.x, dy = -p.y, len2 = dx * dx + dy * dy;
  for (const q of state.players) {
    if (q.team === p.team) continue;
    const t = ((q.x - p.x) * dx + (q.y - p.y) * dy) / len2;
    if (t <= 0.3 || t >= 0.8) continue;
    if (dist(q.x, q.y, p.x + dx * t, p.y + dy * t) < 0.55) return false;
  }
  return true;
}

function shootChance(p: SimPlayer, state: FullMatchState): number {
  let mateGoals = 0, mates = 0;
  for (const q of state.players) {
    if (q === p || q.team !== p.team) continue;
    mateGoals += q.goals;
    mates++;
  }
  if (mates === 0) return SHOOT_CHANCE;
  const avg = mateGoals / mates;
  if (p.goals > avg + 0.25) return 0;
  if (p.goals < avg - 0.25) return SHOOT_CHANCE * 3;
  return SHOOT_CHANCE;
}

function pickPass(p: SimPlayer, idx: number, state: FullMatchState): SimPlayer | null {
  let best: SimPlayer | null = null, bestScore = Infinity;
  const goalX = ATTACK_X[p.team];
  for (let i = 0; i < state.players.length; i++) {
    const q = state.players[i];
    if (i === idx || q.team !== p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < PASS_MIN || d > PASS_MAX || isMarked(state, q)) continue;
    if (q.shotCooldown > 0 && hasCloserTeammate(state, p.team, q)) continue;
    if (repeatedPair(state, p, q)) continue;
    const toGoal = dist(q.x, q.y, goalX, 0);
    const score = (toGoal >= SHOT_RANGE ? 100 : 0) + toGoal + 0.35 * d;
    if (score < bestScore) { bestScore = score; best = q; }
  }
  return best;
}

function decideState(p: SimPlayer, idx: number, state: FullMatchState): SimPlayer['state'] {
  if (state.holderIdx === idx) {
    if (p.holdTicks < p.holdTarget) return 'set';
    if (canShoot(p, state)) return 'shot';
    return pickPass(p, idx, state) ? 'pass' : 'reposition';
  }
  if (state.restartTeam) return state.restartTeam === p.team && teamRank(state, idx) === 0 ? 'receive' : 'reposition';
  const flight = state.flight;
  if (flight) {
    if (flight.kind === 'pass' && flight.targetId === p.card.id) return 'receive';
    return flight.team === p.team ? 'receive' : 'defend';
  }
  if (state.holderIdx >= 0) return state.players[state.holderIdx].team === p.team ? 'receive' : 'defend';
  return teamRank(state, idx) === 0 ? 'receive' : 'defend';
}

function targetFor(state: FullMatchState, p: SimPlayer, idx: number): Spot {
  const team = p.team, ball = state.ball, ownGoalX = ATTACK_X[opponent(team)];
  if (state.holderIdx === idx) {
    const s = shotSpot(p);
    return clampToHalf(team, s.x, s.y);
  }
  if (p.state === 'shot' || p.state === 'pass') return { x: p.x, y: p.y };
  if (p.state === 'receive') {
    const f = state.flight;
    if (state.restartTeam === team) return clampToHalf(team, ball.x, ball.y);
    if (f?.kind === 'pass' && f.targetId === p.card.id) return clampToHalf(team, f.tx ?? ball.x, f.ty ?? ball.y);
    if (!f && state.holderIdx < 0) return clampToHalf(team, ball.x + ball.vx * 0.12, ball.y + ball.vy * 0.12);
    return phaseTarget(state, p, idx);
  }
  if (p.state === 'defend') {
    const rank = teamRank(state, idx), size = state.teams[team].length;
    if (rank === size - 1) return keeperSpot(team, ownGoalX, ball.y + ball.vy * 0.1);
  }
  return phaseTarget(state, p, idx);
}

function resetPossession(state: FullMatchState, p: SimPlayer, out: MatchEvent[]): void {
  const next = opponent(p.team);
  const ball = resetBall(next);
  state.ball = ball;
  state.lastInBounds = { x: ball.x, y: ball.y, z: ball.z };
  state.possession = next;
  state.possessionTicks = 0;
  state.holderIdx = -1;
  state.flight = null;
  state.restartTeam = next;
  state.mustPass = { user: false, ai: false };
  p.holdTicks = 0;
  out.push({ tick: state.tick, type: 'possessionExpired', team: p.team, pos: resetSpot(next) });
}

function transientTarget(state: FullMatchState, p: SimPlayer, idx: number): boolean {
  if (state.holderIdx === idx || p.state === 'shot' || p.state === 'pass') return true;
  if (state.restartTeam === p.team && p.state === 'receive') return true;
  return p.state === 'receive' && !state.flight && state.holderIdx < 0;
}

function moveToward(state: FullMatchState, p: SimPlayer, idx: number): void {
  if (state.flight?.kind === 'pass' && state.flight.targetId === p.card.id) return;
  const raw = targetFor(state, p, idx);
  const dynamic = transientTarget(state, p, idx);
  if (!dynamic) {
    const far = dist(raw.x, raw.y, p.moveTx, p.moveTy) > TARGET_HYSTERESIS;
    if (far && state.tick - p.moveTick >= TARGET_LOCK_TICKS) {
      p.moveTx = raw.x;
      p.moveTy = raw.y;
      p.moveTick = state.tick;
    }
  }
  const tx = dynamic ? raw.x : p.moveTx, ty = dynamic ? raw.y : p.moveTy;
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  if (d < 1e-6) return;
  const carry = state.holderIdx === idx ? 0.85 : 1;
  const stepLen = moveSpeed(p.card, state) * FIXED_DT * carry;
  const f = Math.min(1, stepLen / d);
  const wanted = clampToHalf(p.team, p.x + dx * f, p.y + dy * f);
  let next = separateFromMates(p.team, idx, state.players, wanted);
  if (dist(next.x, next.y, p.x, p.y) < stepLen * 0.2) {
    let block: SimPlayer | null = null;
    let best = Infinity;
    for (const q of state.players) {
      if (q === p || q.team !== p.team) continue;
      const g = dist(q.x, q.y, p.x, p.y);
      if (g < MIN_TEAM_SPACING + 0.2 && g < best) { best = g; block = q; }
    }
    if (block) {
      const rx = p.x - block.x, ry = p.y - block.y, rl = Math.hypot(rx, ry) || 1;
      const t1x = -ry / rl, t1y = rx / rl;
      const dot = t1x * (tx - p.x) + t1y * (ty - p.y);
      const side = Math.abs(dot) < 1e-6 ? (idx % 2 === 0 ? 1 : -1) : dot > 0 ? 1 : -1;
      const sx = p.x + t1x * side * stepLen, sy = p.y + t1y * side * stepLen;
      next = separateFromMates(p.team, idx, state.players, clampToHalf(p.team, sx, sy));
    }
  }
  p.x = next.x;
  p.y = next.y;
}

export function updatePlayers(state: FullMatchState): MatchEvent[] {
  const out: MatchEvent[] = [];
  const control = state.restartTeam ?? (state.holderIdx >= 0 ? state.players[state.holderIdx].team : state.flight?.team ?? null);
  if (control !== state.controlTeam) { state.controlTeam = control; state.controlEpoch++; }
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.cooldown > 0) p.cooldown--;
    if (p.shotCooldown > 0) p.shotCooldown--;
    p.state = decideState(p, i, state);
    if (state.holderIdx === i) {
      p.holdTicks++;
      const held = p.holdTicks - p.holdTarget;
      if (held >= 0 && p.cooldown === 0 && dist(p.x, p.y, ATTACK_X[p.team], 0) < SHOT_RANGE) {
        const canFire = p.shotCooldown === 0 && canShoot(p, state);
        if (!state.mustPass[p.team] && canFire && state.rng() < shootChance(p, state)) { out.push(shoot(state, p)); continue; }
        const mate = pickPass(p, i, state);
        if (mate) {
          state.passPairs[pairKey(p.card.id, mate.card.id)] = state.tick;
          out.push(passBall(state, p, mate));
          continue;
        }
        if (state.teams[p.team].length === 1 && p.shotCooldown === 0 && held >= STALL_GRACE_TICKS) {
          state.mustPass[p.team] = false;
          out.push(shoot(state, p));
          continue;
        }
        resetPossession(state, p, out);
        continue;
      }
    }
    moveToward(state, p, i);
  }
  return out;
}
