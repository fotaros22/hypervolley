import { describe, expect, it } from 'vitest';
import { ATTRIBUTES, baseAttr, getPlayer } from '../src/data/players';
import { TICKS_PER_MINUTE, computeLuck, initPerks, isActive, perkAttr } from '../src/sim/perks';
import type { PerkContext } from '../src/sim/perks';
import { mulberry32 } from '../src/sim/rng';
import { effectiveAttr, maxThrowSpeed, reachRadius, staminaDecay, verticalReach } from '../src/sim/ratings';
import type { RatingsState } from '../src/sim/ratings';

function context(user: string[], ai: string[], seed = 1): PerkContext {
  const teams = { user: user.map(getPlayer), ai: ai.map(getPlayer) };
  return { tick: 0, teams, perks: initPerks(teams, mulberry32(seed)) };
}

describe('moraleBoost', () => {
  it('solo koukouale gets luck -1 and no attribute buffs', () => {
    const ctx = context(['koukouale'], ['tasos', 'qussqussquss']);
    const luck = computeLuck(ctx.teams, ctx.perks);
    expect(luck).toEqual({ user: -1, ai: 0 });
    const k = getPlayer('koukouale');
    for (const attr of ATTRIBUTES) {
      expect(perkAttr(k, attr, ctx)).toBe(baseAttr(k, attr));
    }
  });

  it('paired team gets luck +1, teammates +1 all, koukouale -2 all', () => {
    const ctx = context(['koukouale', 'fotaros'], ['tasos', 'qussqussquss']);
    expect(computeLuck(ctx.teams, ctx.perks)).toEqual({ user: 1, ai: 0 });
    const k = getPlayer('koukouale');
    const mate = getPlayer('fotaros');
    for (const attr of ATTRIBUTES) {
      expect(perkAttr(mate, attr, ctx)).toBe(baseAttr(mate, attr) + 1);
      expect(perkAttr(k, attr, ctx)).toBe(baseAttr(k, attr) - 2);
    }
    const tick = 20 * TICKS_PER_MINUTE;
    expect(perkAttr(mate, 'powershot', { ...ctx, tick })).toBe(baseAttr(mate, 'powershot') + 1);
  });
});

describe('teamworkIg', () => {
  it('tasos with fotaros passing +10, reach unchanged', () => {
    const ctx = context(['fotaros', 'tasos'], ['bekar', 'qussqussquss']);
    const tasos = getPlayer('tasos');
    expect(perkAttr(tasos, 'passing', ctx)).toBe(baseAttr(tasos, 'passing') + 10);
    expect(perkAttr(tasos, 'reach', ctx)).toBe(baseAttr(tasos, 'reach'));
    expect(perkAttr(tasos, 'powershot', ctx)).toBe(baseAttr(tasos, 'powershot'));
  });

  it('tasos without fotaros reach +5, passing unchanged', () => {
    const ctx = context(['tasos'], ['bekar', 'ggnez']);
    const tasos = getPlayer('tasos');
    expect(perkAttr(tasos, 'reach', ctx)).toBe(baseAttr(tasos, 'reach') + 5);
    expect(perkAttr(tasos, 'passing', ctx)).toBe(baseAttr(tasos, 'passing'));
    const withGgnez = context(['ggnez', 'tasos'], ['bekar', 'qussqussquss']);
    expect(perkAttr(tasos, 'reach', withGgnez)).toBe(baseAttr(tasos, 'reach') + 5);
  });
});

describe('timed perk windows and ratings', () => {
  it('applies timers only inside [startTick, endTick) and bekar luck all match', () => {
    const ctx = context(['fotaros'], ['bekar', 'tasos'], 7);
    const perks = ctx.perks;
    const fotaros = getPlayer('fotaros');
    const fire = perks.find((p) => p.playerId === 'fotaros')!;
    expect(perkAttr(fotaros, 'shotAbility', { ...ctx, tick: fire.startTick - 1 })).toBe(baseAttr(fotaros, 'shotAbility'));
    expect(perkAttr(fotaros, 'shotAbility', { ...ctx, tick: fire.startTick })).toBe(baseAttr(fotaros, 'shotAbility') + 10);
    expect(perkAttr(fotaros, 'shotAbility', { ...ctx, tick: fire.endTick })).toBe(baseAttr(fotaros, 'shotAbility'));
    expect(isActive(fire, fire.startTick)).toBe(true);
    expect(isActive(fire, fire.endTick)).toBe(false);

    const bekar = getPlayer('bekar');
    const lick = perks.find((p) => p.playerId === 'bekar')!;
    expect(computeLuck(ctx.teams, perks)).toEqual({ user: 0, ai: 1 });
    expect(perkAttr(bekar, 'passing', { ...ctx, tick: 1 })).toBe(baseAttr(bekar, 'passing'));
    expect(perkAttr(bekar, 'passing', { ...ctx, tick: lick.startTick + 1 })).toBe(99);
    expect(perkAttr(bekar, 'passing', { ...ctx, tick: lick.endTick + 1 })).toBe(baseAttr(bekar, 'passing'));
  });

  it('effectiveAttr scales by luck, stamina decay and bounded noise', () => {
    const ctx = context(['fotaros'], ['bekar', 'tasos'], 42);
    const ggnez = getPlayer('ggnez');
    const matchState: RatingsState = { ...ctx, tick: 40 * 60 * 60, rng: mulberry32(3), luck: { user: 0, ai: 2 } };
    expect(staminaDecay(ggnez, { ...ctx, tick: 40 * 60 * 60 })).toBeCloseTo(1 - 0.15 * (1 - baseAttr(ggnez, 'stamina') / 100), 9);
    const bekar = getPlayer('bekar');
    const often = effectiveAttr(bekar, 'passing', matchState);
    const base = perkAttr(bekar, 'passing', { ...ctx, tick: 40 * 60 * 60 }) * (1 + 2 * 0.02);
    const decay = staminaDecay(bekar, { ...ctx, tick: 40 * 60 * 60 });
    expect(often).toBeGreaterThanOrEqual(base * decay * 0.95);
    expect(often).toBeLessThanOrEqual(base * decay * 1.05);
    expect(maxThrowSpeed(ggnez, { ...ctx, tick: 0, rng: () => 0.5, luck: { user: 0, ai: 0 } })).toBeCloseTo(8 + (baseAttr(ggnez, 'powershot') / 100) * 17, 5);
    const decayG = 1 - 0.15 * (1 - baseAttr(ggnez, 'stamina') / 100);
    expect(reachRadius(ggnez, matchState)).toBeCloseTo(0.6 + ((baseAttr(ggnez, 'reach') * decayG) / 100) * 1.4, 9);
    expect(verticalReach(ggnez, matchState)).toBeCloseTo(0.3 + ((baseAttr(ggnez, 'jumping') * decayG) / 100) * 0.7, 9);
    const decayB = 1 - 0.15 * (1 - baseAttr(bekar, 'stamina') / 100);
    expect(reachRadius(bekar, matchState)).toBeCloseTo(0.6 + ((baseAttr(bekar, 'reach') * decayB * 1.04) / 100) * 1.4, 9);
  });
});
