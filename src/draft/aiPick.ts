import { ATTRIBUTES, PLAYERS, baseAttr } from '../data/players';
import type { PlayerCard } from '../data/players';
import type { Rng } from '../sim/rng';

export type Mode = '1v2' | '2v2' | '3v3';

export const MODE_SIZES: Record<Mode, { user: number; ai: number }> = {
  '1v2': { user: 1, ai: 2 },
  '2v2': { user: 2, ai: 2 },
  '3v3': { user: 3, ai: 3 },
};

export interface DraftResult {
  mode: Mode;
  seed: number;
  userTeam: PlayerCard[];
  aiTeam: PlayerCard[];
}

const LOW_FOUR = new Set(
  [...PLAYERS].sort((a, b) => a.overall - b.overall).slice(0, 4).map((p) => p.id),
);

export function aiPick(available: readonly PlayerCard[], mode: Mode, rng: Rng): PlayerCard {
  const restricted = mode === '1v2' ? available.filter((p) => LOW_FOUR.has(p.id)) : available;
  const pool = restricted.length > 0 ? restricted : available;
  if (pool.length === 0) throw new Error('no available cards');
  const attr = ATTRIBUTES[Math.floor(rng() * ATTRIBUTES.length)];
  let best = pool[0];
  let bestScore = -Infinity;
  for (const card of pool) {
    const noise = 1 + (rng() * 0.3 - 0.15);
    const score = baseAttr(card, attr) * noise;
    if (score > bestScore) {
      bestScore = score;
      best = card;
    }
  }
  return best;
}
