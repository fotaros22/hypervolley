export const ATTRIBUTES = [
  'powershot',
  'shotAbility',
  'reach',
  'jumping',
  'speed',
  'reflexes',
  'passing',
  'stamina',
] as const;

export type AttrKey = (typeof ATTRIBUTES)[number];

export type PerkId =
  | 'doubleDoubleFlickshot'
  | 'nezsAuraShot'
  | 'moraleBoost'
  | 'powershotOfDoom'
  | 'teamworkIg'
  | 'randomAhhShot'
  | 'bekarFeetLick'
  | 'trashCard';

export type AttrTuple = readonly [number, number, number, number, number, number, number, number];

export interface PlayerCard {
  id: string;
  nickname: string;
  number: number;
  attrs: AttrTuple;
  overall: number;
  perk: PerkId;
}

export const PLAYERS: readonly PlayerCard[] = [
  { id: 'fotaros', nickname: 'fotaros', number: 22, attrs: [71, 81, 86, 97, 98, 77, 90, 75], overall: 93, perk: 'doubleDoubleFlickshot' },
  { id: 'ggnez', nickname: 'ggnez', number: 10, attrs: [97, 95, 98, 70, 72, 67, 86, 69], overall: 94, perk: 'nezsAuraShot' },
  { id: 'koukouale', nickname: 'koukouale', number: 21, attrs: [95, 96, 90, 80, 86, 83, 60, 80], overall: 88, perk: 'moraleBoost' },
  { id: 'mellios', nickname: 'mellios', number: 3, attrs: [99, 60, 70, 65, 72, 76, 84, 87], overall: 85, perk: 'powershotOfDoom' },
  { id: 'tasos', nickname: 'tasos', number: 6, attrs: [90, 92, 94, 70, 71, 72, 85, 86], overall: 84, perk: 'teamworkIg' },
  { id: 'qussqussquss', nickname: 'qussqussquss', number: 69, attrs: [85, 80, 76, 75, 90, 78, 80, 67], overall: 78, perk: 'randomAhhShot' },
  { id: 'bekar', nickname: 'bekar', number: 67, attrs: [67, 81, 78, 70, 73, 68, 91, 60], overall: 74, perk: 'bekarFeetLick' },
  { id: 'xanthobabouras', nickname: 'xanthobabouras', number: 13, attrs: [30, 60, 70, 80, 90, 50, 40, 20], overall: 6, perk: 'trashCard' },
];

const BY_ID = new Map(PLAYERS.map((player) => [player.id, player]));

export function getPlayer(id: string): PlayerCard {
  const player = BY_ID.get(id);
  if (!player) throw new Error(`Unknown player: ${id}`);
  return player;
}

export function baseAttr(player: PlayerCard, attr: AttrKey): number {
  return player.attrs[ATTRIBUTES.indexOf(attr)];
}
