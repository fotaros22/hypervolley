import { describe, expect, it } from 'vitest';
import { getPlayer } from '../src/data/players';
import { PERKS, TICKS_PER_MINUTE, initPerks } from '../src/sim/perks';
import type { PerkInstance } from '../src/sim/perks';
import { mulberry32 } from '../src/sim/rng';
import { simulateMatch } from '../src/sim/match';

const teams = {
  user: [getPlayer('fotaros'), getPlayer('ggnez'), getPlayer('koukouale')],
  ai: [getPlayer('mellios'), getPlayer('qussqussquss'), getPlayer('bekar')],
};

function byPlayer(perks: readonly PerkInstance[], id: string): PerkInstance {
  const inst = perks.find((p) => p.playerId === id);
  if (!inst) throw new Error(`missing perk for ${id}`);
  return inst;
}

describe('randomMinute perks', () => {
  it('rolls 1-min perks in [1,39], mellios in [1,30], bekar half-minute in [1,39]', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) {
      const perks = initPerks(teams, mulberry32(seed));
      for (const id of ['fotaros', 'ggnez', 'qussqussquss']) {
        const inst = byPlayer(perks, id);
        const def = PERKS[inst.perk];
        expect(def.trigger).toBe('randomMinute');
        expect(inst.startTick % TICKS_PER_MINUTE).toBe(0);
        const minute = inst.startTick / TICKS_PER_MINUTE;
        expect(minute).toBeGreaterThanOrEqual(1);
        expect(minute).toBeLessThanOrEqual(39);
        expect(inst.endTick - inst.startTick).toBe(1 * TICKS_PER_MINUTE);
        if (id === 'fotaros') seen.add(minute);
      }
      const mellios = byPlayer(perks, 'mellios');
      const melliosMinute = mellios.startTick / TICKS_PER_MINUTE;
      expect(melliosMinute).toBeGreaterThanOrEqual(1);
      expect(melliosMinute).toBeLessThanOrEqual(30);
      expect(mellios.endTick - mellios.startTick).toBe(10 * TICKS_PER_MINUTE);

      const bekar = byPlayer(perks, 'bekar');
      const bekarMinute = bekar.startTick / TICKS_PER_MINUTE;
      expect(bekarMinute).toBeGreaterThanOrEqual(1);
      expect(bekarMinute).toBeLessThanOrEqual(39);
      expect(bekar.endTick - bekar.startTick).toBe(0.5 * TICKS_PER_MINUTE);
    }
    expect(seen.size).toBeGreaterThan(20);
  });

  it('emits perkFired events in the match log at each rolled start tick', () => {
    const match = simulateMatch({
      seed: 7,
      teams: {
        user: [getPlayer('fotaros'), getPlayer('ggnez')],
        ai: [getPlayer('bekar'), getPlayer('tasos')],
      },
    });
    const fired = match.events.filter((e) => e.type === 'perkFired');
    expect(fired.length).toBeGreaterThan(0);
    for (const inst of match.perks) {
      if (PERKS[inst.perk].trigger !== 'randomMinute') continue;
      const ev = fired.find((e) => e.playerId === inst.playerId && e.perkId === inst.perk);
      expect(ev).toBeDefined();
      expect(ev?.tick).toBe(inst.startTick);
      const minute = (ev?.tick ?? 0) / TICKS_PER_MINUTE;
      expect(minute).toBeGreaterThanOrEqual(1);
      expect(minute).toBeLessThanOrEqual(39);
    }
    expect(match.events.some((e) => e.type === 'perkFired' && e.playerId === 'tasos' && e.perkId === 'teamworkIg' && e.tick === 0)).toBe(true);
  });
});
