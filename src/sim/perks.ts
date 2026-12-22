import { baseAttr } from '../data/players';
import type { AttrKey, PerkId, PlayerCard } from '../data/players';
import type { Team } from './court';
import type { Rng } from './rng';

export const TICKS_PER_MINUTE = 60 * 60;
export const TEAMS: readonly Team[] = ['user', 'ai'];

export type EffectTarget = 'self' | 'teammates' | 'opponents';

export type PerkEffect =
  | { kind: 'attr'; target: EffectTarget; attr: AttrKey | 'all'; op: 'add' | 'set'; value: number; fromRoll?: boolean }
  | { kind: 'luck'; value: number; soloValue?: number }
  | { kind: 'teammate'; teammateId: string; attr: AttrKey; value: number; elseAttr: AttrKey; elseValue: number };

export interface PerkDef {
  trigger: 'matchStart' | 'randomMinute';
  windowMinutes?: number;
  rollRange?: readonly [number, number];
  effects: readonly PerkEffect[];
}

export const PERKS: Record<PerkId, PerkDef> = {
  doubleDoubleFlickshot: {
    trigger: 'randomMinute', windowMinutes: 1,
    effects: [
      { kind: 'attr', target: 'self', attr: 'shotAbility', op: 'add', value: 10 },
      { kind: 'attr', target: 'opponents', attr: 'reflexes', op: 'add', value: -5 },
    ],
  },
  nezsAuraShot: {
    trigger: 'randomMinute', windowMinutes: 1,
    effects: [
      { kind: 'attr', target: 'self', attr: 'powershot', op: 'set', value: 99 },
      { kind: 'attr', target: 'self', attr: 'shotAbility', op: 'set', value: 99 },
      { kind: 'attr', target: 'opponents', attr: 'jumping', op: 'add', value: -5 },
    ],
  },
  moraleBoost: {
    trigger: 'matchStart',
    effects: [
      { kind: 'attr', target: 'teammates', attr: 'all', op: 'add', value: 1 },
      { kind: 'attr', target: 'self', attr: 'all', op: 'add', value: -2 },
      { kind: 'luck', value: 1, soloValue: -1 },
    ],
  },
  powershotOfDoom: {
    trigger: 'randomMinute', windowMinutes: 10, rollRange: [1, 30],
    effects: [{ kind: 'attr', target: 'self', attr: 'shotAbility', op: 'add', value: 20 }],
  },
  teamworkIg: {
    trigger: 'matchStart',
    effects: [{ kind: 'teammate', teammateId: 'fotaros', attr: 'passing', value: 10, elseAttr: 'reach', elseValue: 5 }],
  },
  randomAhhShot: {
    trigger: 'randomMinute', windowMinutes: 1,
    effects: [
      { kind: 'attr', target: 'self', attr: 'powershot', op: 'add', value: 10 },
      { kind: 'attr', target: 'self', attr: 'shotAbility', op: 'add', value: -10 },
    ],
  },
  bekarFeetLick: {
    trigger: 'randomMinute', windowMinutes: 0.5,
    effects: [
      { kind: 'attr', target: 'self', attr: 'passing', op: 'set', value: 99 },
      { kind: 'luck', value: 1 },
    ],
  },
  trashCard: {
    trigger: 'matchStart',
    effects: [{ kind: 'attr', target: 'self', attr: 'powershot', op: 'add', value: 0, fromRoll: true }],
  },
};

export interface PerkInstance {
  playerId: string;
  team: Team;
  perk: PerkId;
  startTick: number;
  endTick: number;
  roll?: number;
}

export function isActive(inst: PerkInstance, tick: number): boolean {
  return tick >= inst.startTick && tick < inst.endTick;
}

export function initPerks(teams: Record<Team, readonly PlayerCard[]>, rng: Rng): PerkInstance[] {
  const out: PerkInstance[] = [];
  for (const team of TEAMS) {
    for (const player of teams[team]) {
      const def = PERKS[player.perk];
      const inst: PerkInstance = { playerId: player.id, team, perk: player.perk, startTick: 0, endTick: Infinity };
      if (def.trigger === 'randomMinute') {
        const [lo, hi] = def.rollRange ?? [1, 39];
        const minute = lo + Math.floor(rng() * (hi - lo + 1));
        inst.startTick = minute * TICKS_PER_MINUTE;
        inst.endTick = inst.startTick + Math.round((def.windowMinutes ?? 1) * TICKS_PER_MINUTE);
      }
      if (player.perk === 'trashCard') inst.roll = 6 + Math.floor(rng() * 2);
      out.push(inst);
    }
  }
  return out;
}

export function computeLuck(teams: Record<Team, readonly PlayerCard[]>, perks: readonly PerkInstance[]): Record<Team, number> {
  const luck: Record<Team, number> = { user: 0, ai: 0 };
  for (const inst of perks) {
    const def = PERKS[inst.perk];
    for (const eff of def.effects) {
      if (eff.kind !== 'luck') continue;
      const solo = teams[inst.team].length === 1;
      luck[inst.team] += solo && eff.soloValue !== undefined ? eff.soloValue : eff.value;
    }
  }
  return luck;
}

export interface PerkContext {
  tick: number;
  teams: Record<Team, readonly PlayerCard[]>;
  perks: readonly PerkInstance[];
}

export function teamOf(ctx: PerkContext, playerId: string): Team | null {
  for (const team of TEAMS) {
    if (ctx.teams[team].some((p) => p.id === playerId)) return team;
  }
  return null;
}

export function perkAttr(player: PlayerCard, attr: AttrKey, ctx: PerkContext): number {
  const team = teamOf(ctx, player.id);
  if (!team) return baseAttr(player, attr);
  const roster = ctx.teams[team];
  const solo = ctx.teams[team].length === 1;
  let set: number | undefined;
  let add = 0;
  for (const inst of ctx.perks) {
    if (!isActive(inst, ctx.tick)) continue;
    if (inst.perk === 'moraleBoost' && solo) continue;
    for (const eff of PERKS[inst.perk].effects) {
      if (eff.kind === 'luck') continue;
      if (eff.kind === 'teammate') {
        if (inst.playerId !== player.id) continue;
        const hasMate = roster.some((p) => p.id === eff.teammateId && p.id !== inst.playerId);
        if (hasMate && attr === eff.attr) add += eff.value;
        if (!hasMate && attr === eff.elseAttr) add += eff.elseValue;
        continue;
      }
      const applies =
        eff.target === 'self' ? inst.playerId === player.id
          : eff.target === 'teammates' ? inst.team === team && inst.playerId !== player.id
            : inst.team !== team;
      if (!applies || (eff.attr !== 'all' && eff.attr !== attr)) continue;
      if (eff.op === 'set') set = eff.value;
      else add += eff.fromRoll ? inst.roll ?? 0 : eff.value;
    }
  }
  return Math.max(0, (set ?? baseAttr(player, attr)) + add);
}
