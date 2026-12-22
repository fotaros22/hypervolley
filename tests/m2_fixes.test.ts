import { describe, expect, it } from 'vitest';
import { getPlayer } from '../src/data/players';
import { BALL_RADIUS, createBall } from '../src/sim/ball';
import { resolveBall } from '../src/sim/ballControl';
import { createFullMatch, createMatch, simulateMatch, step } from '../src/sim/match';
import type { FullMatchConfig } from '../src/sim/match';
import { attrNoNoise } from '../src/sim/ratings';
import { mulberry32 } from '../src/sim/rng';
import { POSSESSION_TICKS } from '../src/sim/rules';

function twoVtwo(seed = 42): FullMatchConfig {
  return {
    seed,
    teams: {
      user: [getPlayer('fotaros'), getPlayer('ggnez')],
      ai: [getPlayer('bekar'), getPlayer('tasos')],
    },
  };
}

describe('shot range and balance', () => {
  it('keeps every shot strictly inside 9m and seed 42 within stat bounds', () => {
    const state = simulateMatch(twoVtwo());
    const shots = state.events.filter((e) => e.type === 'shot');
    expect(shots.length).toBeGreaterThan(0);
    for (const shot of shots) {
      const goalX = shot.team === 'user' ? 12 : 0;
      const distance = Math.hypot(goalX - shot.pos!.x, shot.pos!.y);
      expect(distance).toBeLessThan(9);
    }
    for (const p of state.players) {
      expect(p.shots).toBeLessThan(40);
      expect(p.saves).toBeLessThan(40);
    }
    expect(state.score.user).toBeGreaterThanOrEqual(2);
    expect(state.score.user).toBeLessThanOrEqual(10);
    expect(state.score.ai).toBeGreaterThanOrEqual(2);
    expect(state.score.ai).toBeLessThanOrEqual(10);
  });

  it('keeps every 3v3 shot inside 9m too', () => {
    const state = simulateMatch({
      seed: 42,
      teams: {
        user: [getPlayer('fotaros'), getPlayer('ggnez'), getPlayer('koukouale')],
        ai: [getPlayer('bekar'), getPlayer('tasos'), getPlayer('mellios')],
      },
    });
    const shots = state.events.filter((e) => e.type === 'shot');
    expect(shots.length).toBeGreaterThan(0);
    for (const shot of shots) {
      const goalX = shot.team === 'user' ? 12 : 0;
      expect(Math.hypot(goalX - shot.pos!.x, shot.pos!.y)).toBeLessThan(9);
    }
  });
});

describe('reflex save roll', () => {
  it('saves at about reflexes/100 and passes through on a failed roll', () => {
    const state = createFullMatch(twoVtwo());
    for (const p of state.players) {
      if (p.card.id === 'tasos') {
        p.x = 10;
        p.y = 0;
      } else {
        p.x = p.team === 'user' ? 1 : 8;
        p.y = -3.4;
      }
      p.cooldown = 0;
    }
    state.restartTeam = null;
    const tasos = state.players.find((p) => p.card.id === 'tasos')!;
    const expected = attrNoNoise(tasos.card, 'reflexes', state) / 100;
    const trials = 2000;
    let saves = 0;
    for (let k = 0; k < trials; k++) {
      state.holderIdx = -1;
      state.mustPass = { user: false, ai: false };
      state.flight = { kind: 'shot', team: 'user', by: 'fotaros', age: 0, tried: [] };
      state.ball = { x: 10, y: 0, z: 1.2, vx: 0, vy: 0, vz: 0 };
      state.rng = mulberry32(k + 1);
      if (resolveBall(state).some((e) => e.type === 'save')) saves++;
    }
    expect(Math.abs(saves / trials - expected)).toBeLessThan(0.04);

    const scripted = (roll: number) => {
      let calls = 0;
      const seq = [0.5, roll, 0.5];
      state.rng = () => seq[Math.min(calls++, seq.length - 1)];
    };
    state.holderIdx = -1;
    state.mustPass = { user: false, ai: false };
    state.flight = { kind: 'shot', team: 'user', by: 'fotaros', age: 0, tried: [] };
    state.ball = { x: 10, y: 0, z: 1.2, vx: 0, vy: 0, vz: 0 };
    scripted(0.999);
    expect(resolveBall(state).some((e) => e.type === 'save')).toBe(false);
    expect(state.holderIdx).toBe(-1);

    state.flight = { kind: 'shot', team: 'user', by: 'fotaros', age: 0, tried: [] };
    state.ball = { x: 10, y: 0, z: 1.2, vx: 0, vy: 0, vz: 0 };
    scripted(0);
    expect(resolveBall(state).some((e) => e.type === 'save')).toBe(true);
    expect(state.holderIdx).toBe(state.players.indexOf(tasos));
  });
});

describe('livelock guard', () => {
  it('does not repeat the same team/player/position shot within 30s', () => {
    const state = simulateMatch(twoVtwo());
    const shots = state.events.filter((e) => e.type === 'shot');
    const last = new Map<string, number>();
    for (const shot of shots) {
      const key = `${shot.team}|${shot.playerId}|${shot.pos!.x.toFixed(1)},${shot.pos!.y.toFixed(1)}`;
      const prev = last.get(key);
      if (prev !== undefined) expect(shot.tick - prev).toBeGreaterThan(30 * 60);
      last.set(key, shot.tick);
    }
    expect(shots.length).toBeGreaterThan(0);
  });
});

describe('possession clock follows the ball half', () => {
  it('switches and expires the 10s clock for the team whose half holds the ball', () => {
    const state = createMatch(99);
    state.possession = 'user';
    state.possessionTicks = 50;
    state.ball = createBall(9, 0, 1.5);
    expect(step(state)).toEqual([]);
    expect(state.possession).toBe('ai');
    expect(state.possessionTicks).toBe(0);

    for (let i = 0; i < POSSESSION_TICKS - 1; i++) step(state);
    expect(state.possession).toBe('ai');
    expect(state.possessionTicks).toBe(POSSESSION_TICKS - 1);
    const events = step(state);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'possessionExpired', team: 'ai' });
    expect(state.possession).toBe('user');
    expect(state.ball.x).toBe(2);
    expect(state.ball.z).toBe(BALL_RADIUS);
  });
});
