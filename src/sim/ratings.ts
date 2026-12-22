import type { AttrKey, PlayerCard } from '../data/players';
import type { Team } from './court';
import { TICKS_PER_MINUTE, perkAttr, teamOf } from './perks';
import type { PerkContext } from './perks';
import type { Rng } from './rng';

export interface RatingsState extends PerkContext {
  rng: Rng;
  luck: Record<Team, number>;
}

export const NOISE_MIN = 0.95;
export const NOISE_MAX = 1.05;

export function baseWithPerks(player: PlayerCard, attr: AttrKey, matchState: PerkContext): number {
  return perkAttr(player, attr, matchState);
}

export function staminaDecay(player: PlayerCard, matchState: PerkContext): number {
  const minute = Math.min(40, matchState.tick / TICKS_PER_MINUTE);
  const stamina = perkAttr(player, 'stamina', matchState);
  return 1 - 0.15 * (1 - stamina / 100) * (minute / 40);
}

export function teamLuck(matchState: RatingsState, team: Team): number {
  return matchState.luck[team];
}

export function attrNoNoise(player: PlayerCard, attr: AttrKey, matchState: RatingsState): number {
  const mods = perkAttr(player, attr, matchState);
  const decay = staminaDecay(player, matchState);
  const team = teamOf(matchState, player.id);
  const luck = team ? matchState.luck[team] : 0;
  return mods * decay * (1 + luck * 0.02);
}

export function effectiveAttr(player: PlayerCard, attr: AttrKey, matchState: RatingsState): number {
  const noise = NOISE_MIN + matchState.rng() * (NOISE_MAX - NOISE_MIN);
  return attrNoNoise(player, attr, matchState) * noise;
}

export function maxThrowSpeed(player: PlayerCard, matchState: RatingsState): number {
  return 8 + (effectiveAttr(player, 'powershot', matchState) / 100) * 17;
}

export function shotSpread(player: PlayerCard, matchState: RatingsState): number {
  return (1 - effectiveAttr(player, 'shotAbility', matchState) / 100) * 0.4;
}

export function passSpread(player: PlayerCard, matchState: RatingsState): number {
  return (1 - effectiveAttr(player, 'passing', matchState) / 100) * 0.5;
}

export function reachRadius(player: PlayerCard, matchState: RatingsState): number {
  return 0.6 + (attrNoNoise(player, 'reach', matchState) / 100) * 1.4;
}

export function verticalReach(player: PlayerCard, matchState: RatingsState): number {
  return 0.3 + (attrNoNoise(player, 'jumping', matchState) / 100) * 0.7;
}

export function touchHeight(player: PlayerCard, matchState: RatingsState): number {
  return 1 + verticalReach(player, matchState);
}

export function moveSpeed(player: PlayerCard, matchState: RatingsState): number {
  return 4 + (attrNoNoise(player, 'speed', matchState) / 100) * 4;
}
