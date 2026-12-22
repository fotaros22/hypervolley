import { describe, expect, it } from 'vitest';
import { getPlayer } from '../src/data/players';
import type { PlayerCard } from '../src/data/players';
import { SHOT_COOLDOWN_TICKS } from '../src/sim/actions';
import { updatePlayers } from '../src/sim/aiPlayer';
import { resolveBall } from '../src/sim/ballControl';
import { createFullMatch, simulateMatch } from '../src/sim/match';
import type { FullMatchConfig } from '../src/sim/match';

function twoVtwo(seed: number): FullMatchConfig {
  return {
    seed,
    teams: {
      user: [getPlayer('fotaros'), getPlayer('ggnez')],
      ai: [getPlayer('bekar'), getPlayer('tasos')],
    },
  };
}

function withAttr(card: PlayerCard, index: number, value: number): PlayerCard {
  const attrs = card.attrs.map((a, i) => (i === index ? value : a)) as unknown as PlayerCard['attrs'];
  return { ...card, attrs };
}

function saveAttempt(shooterPowershot: number, roll: number): boolean {
  const state = createFullMatch(twoVtwo(1));
  const shooter = state.players.find((p) => p.card.id === 'fotaros')!;
  const keeper = state.players.find((p) => p.card.id === 'tasos')!;
  shooter.card = withAttr(shooter.card, 0, shooterPowershot);
  keeper.card = withAttr(withAttr(keeper.card, 2, 80), 5, 99);
  for (const p of state.players) {
    p.cooldown = 0;
    p.x = p === keeper ? 10 : p.team === 'user' ? 1 : 8;
    p.y = p === keeper ? 0 : -3.4;
  }
  state.restartTeam = null;
  state.holderIdx = -1;
  state.mustPass = { user: false, ai: false };
  state.flight = { kind: 'shot', team: 'user', by: 'fotaros', age: 0, tried: [] };
  state.ball = { x: 10, y: 0, z: 1.2, vx: 0, vy: 0, vz: 0 };
  let calls = 0;
  const seq = [0.5, roll, 0.5];
  state.rng = () => seq[Math.min(calls++, seq.length - 1)];
  return resolveBall(state).some((e) => e.type === 'save');
}

describe('M5 tuning pass', () => {
  it('keeps every player from shooting again within 4 seconds', () => {
    const state = simulateMatch(twoVtwo(42));
    const lastShot = new Map<string, number>();
    let shots = 0;
    for (const ev of state.events) {
      if (ev.type !== 'shot' || !ev.playerId) continue;
      shots++;
      const prev = lastShot.get(ev.playerId);
      if (prev !== undefined) expect(ev.tick - prev).toBeGreaterThanOrEqual(SHOT_COOLDOWN_TICKS);
      lastShot.set(ev.playerId, ev.tick);
    }
    expect(shots).toBeGreaterThan(0);
  });

  it('keeps seeds 1, 7, 13, 42 within shots, saves, goal and share bounds', () => {
    for (const seed of [1, 7, 13, 42]) {
      const state = simulateMatch(twoVtwo(seed));
      expect(state.score.user).toBeGreaterThanOrEqual(2);
      expect(state.score.user).toBeLessThanOrEqual(15);
      expect(state.score.ai).toBeGreaterThanOrEqual(2);
      expect(state.score.ai).toBeLessThanOrEqual(15);
      for (const p of state.players) {
        expect(p.shots).toBeLessThan(40);
        expect(p.saves).toBeLessThan(40);
      }
      for (const team of ['user', 'ai'] as const) {
        const players = state.players.filter((p) => p.team === team);
        const total = players.reduce((sum, p) => sum + p.goals, 0);
        expect(total).toBeGreaterThan(0);
        for (const p of players) expect(p.goals / total).toBeLessThanOrEqual(0.6);
      }
    }
  });

  it('does not pass to the recent shooter when a teammate is closer to the ball', () => {
    const state = createFullMatch({
      seed: 1,
      teams: {
        user: [getPlayer('fotaros'), getPlayer('ggnez'), getPlayer('koukouale')],
        ai: [getPlayer('bekar'), getPlayer('tasos'), getPlayer('mellios')],
      },
    });
    const [holder, recent, other] = state.players;
    holder.x = 5;
    holder.y = 0;
    recent.x = 5;
    recent.y = 3;
    other.x = 5;
    other.y = -3;
    holder.holdTicks = 60;
    holder.holdTarget = 60;
    holder.cooldown = 0;
    holder.shotCooldown = 0;
    recent.shotCooldown = 240;
    other.shotCooldown = 0;
    state.holderIdx = 0;
    state.restartTeam = null;
    state.flight = null;
    state.mustPass.user = false;
    state.ball = { x: 5, y: 0, z: 1.15, vx: 0, vy: 0, vz: 0 };
    state.rng = () => 0.999;
    const events = updatePlayers(state);
    const pass = events.find((e) => e.type === 'pass');
    expect(pass).toBeDefined();
    expect(pass!.targetId).toBe(other.card.id);
  });

  it('caps reflex saves at 80% and reduces them for dominant shooters', () => {
    expect(saveAttempt(71, 0.82)).toBe(false);
    expect(saveAttempt(71, 0.78)).toBe(true);
    expect(saveAttempt(95, 0.66)).toBe(false);
    expect(saveAttempt(95, 0.64)).toBe(true);
  });
});
