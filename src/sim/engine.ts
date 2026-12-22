import { BALL_RADIUS, ballAt, createBall } from './ball';
import { halfOf, opponent } from './court';
import type { Team } from './court';
import { stepBall } from './physics';
import { mulberry32 } from './rng';
import { detectGoal, isOutOfBounds, resetBall, stepPossession } from './rules';
import { TEAMS, computeLuck, initPerks } from './perks';
import { HANDS_Z } from './actions';
import { HOLD_MIN_TICKS, homeSpot } from './aiSpots';
import { updatePlayers } from './aiPlayer';
import { resolveBall } from './ballControl';
import type { FullMatchState, MatchEvent, MatchTeams, SimPlayer } from './match';

export interface FullMatchConfig {
  seed: number;
  teams: MatchTeams;
}

const MATCH_END_TICK = 40 * 60 * 60;

export function createFullMatch(config: FullMatchConfig): FullMatchState {
  const rng = mulberry32(config.seed);
  const teams = config.teams;
  const perks = initPerks(teams, rng);
  const luck = computeLuck(teams, perks);
  const players: SimPlayer[] = [];
  for (const team of TEAMS) {
    teams[team].forEach((card, idx) => {
      const home = homeSpot(team, idx, teams[team].length);
      players.push({
        card, team, x: home.x, y: home.y, state: 'reposition',
        holdTicks: 0, holdTarget: HOLD_MIN_TICKS, cooldown: 0, shotCooldown: 0,
        lastShotX: -1, lastShotY: -1, moveTx: home.x, moveTy: home.y, moveTick: -120,
        goals: 0, shots: 0, saves: 0, passes: 0, touches: 0,
      });
    });
  }
  const ball = createBall(6, 0, BALL_RADIUS);
  const events: MatchEvent[] = perks
    .filter((inst) => inst.startTick === 0)
    .map((inst) => ({ tick: 0, type: 'perkFired', team: inst.team, playerId: inst.playerId, perkId: inst.perk }));
  return {
    seed: config.seed,
    rng,
    tick: 0,
    ball,
    possession: halfOf(ball.x),
    possessionTicks: 0,
    score: { user: 0, ai: 0 },
    lastInBounds: { x: ball.x, y: ball.y, z: ball.z },
    events,
    ended: false,
    teams,
    players,
    perks,
    luck,
    holderIdx: -1,
    flight: null,
    restartTeam: null,
    mustPass: { user: false, ai: false },
    controlTeam: null,
    controlEpoch: 0,
    passPairs: {},
  };
}

function holdBall(state: FullMatchState, idx: number): void {
  const p = state.players[idx];
  state.ball = { x: p.x, y: p.y, z: HANDS_Z, vx: 0, vy: 0, vz: 0 };
  state.lastInBounds = { x: p.x, y: p.y, z: HANDS_Z };
}

function resetPossession(state: FullMatchState, team: Team): void {
  const b = resetBall(team);
  state.ball = b;
  state.possession = team;
  state.possessionTicks = 0;
  state.holderIdx = -1;
  state.flight = null;
  state.restartTeam = team;
  state.mustPass = { user: false, ai: false };
  state.lastInBounds = { x: b.x, y: b.y, z: b.z };
}

export function stepFullMatch(state: FullMatchState): MatchEvent[] {
  if (state.ended) return [];
  state.tick += 1;
  const tick = state.tick;
  const emitted: MatchEvent[] = [];
  for (const inst of state.perks) {
    if (inst.startTick === tick) {
      emitted.push({ tick, type: 'perkFired', team: inst.team, playerId: inst.playerId, perkId: inst.perk });
    }
  }
  for (const ev of updatePlayers(state)) emitted.push(ev);
  let restarted = false;
  if (state.holderIdx >= 0) {
    holdBall(state, state.holderIdx);
  } else {
    const prev = state.ball;
    const next = stepBall(prev);
    const goal = detectGoal(prev, next);
    if (goal) {
      state.score[goal.team] += 1;
      const flight = state.flight;
      const scorer = flight?.kind === 'shot' ? state.players.find((p) => p.card.id === flight.by) : undefined;
      if (scorer) scorer.goals += 1;
      resetPossession(state, opponent(goal.team));
      emitted.push({ tick, type: 'goal', team: goal.team, playerId: scorer?.card.id, pos: goal.pos });
      restarted = true;
    } else if (isOutOfBounds(next)) {
      const pos = isOutOfBounds(prev) ? { ...state.lastInBounds } : { x: prev.x, y: prev.y, z: prev.z };
      const team = state.possession;
      const thrower = state.flight?.by;
      state.ball = ballAt(pos);
      state.possession = opponent(team);
      state.possessionTicks = 0;
      state.holderIdx = -1;
      state.flight = null;
      state.restartTeam = state.possession;
      state.mustPass = { user: false, ai: false };
      state.lastInBounds = { x: pos.x, y: pos.y, z: pos.z };
      emitted.push({ tick, type: 'outOfBounds', team, playerId: thrower, pos });
      restarted = true;
    } else {
      state.ball = next;
      state.lastInBounds = { x: next.x, y: next.y, z: next.z };
      for (const ev of resolveBall(state)) emitted.push(ev);
      if (state.holderIdx >= 0) holdBall(state, state.holderIdx);
    }
  }
  if (!restarted) {
    const expired = stepPossession(state);
    if (expired) {
      state.holderIdx = -1;
      state.flight = null;
      state.restartTeam = state.possession;
      state.mustPass = { user: false, ai: false };
      state.lastInBounds = { x: state.ball.x, y: state.ball.y, z: state.ball.z };
      emitted.push(expired);
    }
  }
  if (tick >= MATCH_END_TICK) {
    state.ended = true;
    // Draws attribute matchEnd to user.
    const winner: Team = state.score.ai > state.score.user ? 'ai' : 'user';
    emitted.push({ tick, type: 'matchEnd', team: winner });
  }
  for (const ev of emitted) state.events.push(ev);
  return emitted;
}

export function simulateMatch(config: FullMatchConfig): FullMatchState {
  const state = createFullMatch(config);
  while (!state.ended) stepFullMatch(state);
  return state;
}
