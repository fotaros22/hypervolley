import { describe, expect, it } from 'vitest';
import { PLAYERS, getPlayer } from '../src/data/players';
import { MODE_SIZES, aiPick } from '../src/draft/aiPick';
import {
  createDraftState,
  draftResult,
  newSeedState,
  pickAiCard,
  pickHumanCard,
  startDraft,
} from '../src/draft/state';
import { mulberry32 } from '../src/sim/rng';

const LOW_FOUR = new Set(['xanthobabouras', 'bekar', 'qussqussquss', 'tasos']);

function seqRng(values: number[]): () => number {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

describe('aiPick', () => {
  it('is seeded, deterministic and varies across seeds', () => {
    const available = [...PLAYERS];
    expect(aiPick(available, '2v2', mulberry32(123)).id).toBe(
      aiPick(available, '2v2', mulberry32(123)).id,
    );
    const picks = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      picks.add(aiPick(available, '2v2', mulberry32(seed)).id);
    }
    expect(picks.size).toBeGreaterThan(1);
  });

  it('rolls one random attr and applies +-15% noise', () => {
    const ggnez = getPlayer('ggnez');
    const koukouale = getPlayer('koukouale');
    const equalNoise = seqRng([0, 0.5, 0.5]);
    expect(aiPick([ggnez, koukouale], '2v2', equalNoise).id).toBe('ggnez');
    const flippedNoise = seqRng([0, 0, 1]);
    expect(aiPick([ggnez, koukouale], '2v2', flippedNoise).id).toBe('koukouale');
  });

  it('restricts 1v2 AI picks to the four lowest-OVR cards', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const pick = aiPick([...PLAYERS], '1v2', mulberry32(seed));
      expect(LOW_FOUR.has(pick.id)).toBe(true);
    }
    const withoutTasos = PLAYERS.filter((p) => p.id !== 'tasos');
    for (let seed = 1; seed <= 50; seed++) {
      const pick = aiPick(withoutTasos, '1v2', mulberry32(seed));
      expect(LOW_FOUR.has(pick.id)).toBe(true);
      expect(pick.id).not.toBe('tasos');
    }
    const any = new Set<string>();
    for (let seed = 1; seed <= 100; seed++) {
      any.add(aiPick([...PLAYERS], '2v2', mulberry32(seed)).id);
    }
    expect([...any].some((id) => !LOW_FOUR.has(id))).toBe(true);
  });
});

describe('draft state machine', () => {
  it('starts at mode-select with the three mode sizes', () => {
    const state = createDraftState(42);
    expect(state.phase).toBe('mode-select');
    expect(state.mode).toBeNull();
    expect(state.seed).toBe(42);
    expect(MODE_SIZES).toEqual({
      '1v2': { user: 1, ai: 2 },
      '2v2': { user: 2, ai: 2 },
      '3v3': { user: 3, ai: 3 },
    });
  });

  it('drafts 2v2 alternately, human first, with no repicks and reaches ready', () => {
    let s = startDraft(createDraftState(42), '2v2');
    expect(s.phase).toBe('draft');
    expect(s.turn).toBe('user');
    expect(s.remaining).toHaveLength(8);
    s = pickHumanCard(s, 'fotaros');
    expect(s.userTeam.map((p) => p.id)).toEqual(['fotaros']);
    expect(s.turn).toBe('ai');
    expect(pickHumanCard(s, 'ggnez')).toBe(s);
    const ai1 = pickAiCard(s);
    expect(ai1.picked).not.toBeNull();
    s = ai1.state;
    expect(s.aiTeam).toHaveLength(1);
    expect(s.turn).toBe('user');
    expect(pickHumanCard(s, 'fotaros')).toBe(s);
    const second = s.remaining[0].id;
    s = pickHumanCard(s, second);
    expect(s.userTeam).toHaveLength(2);
    expect(s.turn).toBe('ai');
    const ai2 = pickAiCard(s);
    s = ai2.state;
    expect(s.phase).toBe('ready');
    expect(s.turn).toBeNull();
    expect(s.remaining).toHaveLength(4);
    const result = draftResult(s)!;
    expect(result.mode).toBe('2v2');
    expect(result.seed).toBe(42);
    expect(result.userTeam.map((p) => p.id)).toEqual(['fotaros', second]);
    expect(result.aiTeam).toHaveLength(2);
    expect(new Set([...result.userTeam, ...result.aiTeam].map((p) => p.id)).size).toBe(4);
    expect(pickAiCard(s).picked).toBeNull();
  });

  it('gives AI two consecutive picks in 1v2 after the solo human pick', () => {
    let s = startDraft(createDraftState(7), '1v2');
    s = pickHumanCard(s, 'ggnez');
    expect(s.turn).toBe('ai');
    const order: string[] = [];
    while (s.phase === 'draft') {
      const r = pickAiCard(s);
      expect(r.picked).not.toBeNull();
      order.push(r.picked!.id);
      s = r.state;
    }
    expect(order).toHaveLength(2);
    const result = draftResult(s)!;
    expect(result.userTeam).toHaveLength(1);
    expect(result.aiTeam).toHaveLength(2);
    for (const p of result.aiTeam) expect(LOW_FOUR.has(p.id)).toBe(true);
  });

  it('completes 3v3 after six alternating picks', () => {
    let s = startDraft(createDraftState(9), '3v3');
    const order: string[] = [];
    while (s.phase === 'draft') {
      if (s.turn === 'user') {
        s = pickHumanCard(s, s.remaining[0].id);
        order.push('user');
      } else {
        const r = pickAiCard(s);
        expect(r.picked).not.toBeNull();
        s = r.state;
        order.push('ai');
      }
      expect(s.remaining.length).toBeGreaterThanOrEqual(2);
    }
    expect(order).toEqual(['user', 'ai', 'user', 'ai', 'user', 'ai']);
    const result = draftResult(s)!;
    expect(result.userTeam).toHaveLength(3);
    expect(result.aiTeam).toHaveLength(3);
    expect(s.remaining).toHaveLength(2);
  });

  it('produces the same result for the same seed and resets on a new seed', () => {
    const run = (seed: number) => {
      let s = startDraft(createDraftState(seed), '2v2');
      s = pickHumanCard(s, s.remaining[0].id);
      s = pickAiCard(s).state;
      s = pickHumanCard(s, s.remaining[0].id);
      s = pickAiCard(s).state;
      return draftResult(s)!;
    };
    expect(run(42)).toEqual(run(42));
    const reset = newSeedState(42, 12345);
    expect(reset.phase).toBe('mode-select');
    expect(reset.seed).toBe(12345);
    expect(newSeedState(12345, 12345).seed).toBe(12346);
  });
});
