import { PLAYERS } from '../data/players';
import type { PlayerCard } from '../data/players';
import { mulberry32 } from '../sim/rng';
import type { Rng } from '../sim/rng';
import { MODE_SIZES, aiPick } from './aiPick';
import type { DraftResult, Mode } from './aiPick';

export { MODE_SIZES } from './aiPick';
export type { DraftResult, Mode } from './aiPick';

export type DraftPhase = 'mode-select' | 'draft' | 'ready';
export type Turn = 'user' | 'ai';

export interface DraftState {
  phase: DraftPhase;
  mode: Mode | null;
  seed: number;
  rng: Rng;
  remaining: PlayerCard[];
  userTeam: PlayerCard[];
  aiTeam: PlayerCard[];
  turn: Turn | null;
}

export function createDraftState(seed: number = Date.now()): DraftState {
  return {
    phase: 'mode-select',
    mode: null,
    seed,
    rng: mulberry32(seed),
    remaining: [...PLAYERS],
    userTeam: [],
    aiTeam: [],
    turn: null,
  };
}

export function startDraft(state: DraftState, mode: Mode): DraftState {
  return {
    phase: 'draft',
    mode,
    seed: state.seed,
    rng: mulberry32(state.seed),
    remaining: [...PLAYERS],
    userTeam: [],
    aiTeam: [],
    turn: 'user',
  };
}

function advance(state: DraftState): DraftState {
  const mode = state.mode!;
  const sizes = MODE_SIZES[mode];
  const userDone = state.userTeam.length >= sizes.user;
  const aiDone = state.aiTeam.length >= sizes.ai;
  if (userDone && aiDone) return { ...state, phase: 'ready', turn: null };
  let turn: Turn = state.turn === 'user' ? 'ai' : 'user';
  if (turn === 'user' && userDone) turn = 'ai';
  if (turn === 'ai' && aiDone) turn = 'user';
  return { ...state, turn };
}

export function pickHumanCard(state: DraftState, playerId: string): DraftState {
  if (state.phase !== 'draft' || state.turn !== 'user' || !state.mode) return state;
  const card = state.remaining.find((p) => p.id === playerId);
  if (!card) return state;
  return advance({
    ...state,
    userTeam: [...state.userTeam, card],
    remaining: state.remaining.filter((p) => p.id !== card.id),
  });
}

export function pickAiCard(state: DraftState): { state: DraftState; picked: PlayerCard | null } {
  if (state.phase !== 'draft' || state.turn !== 'ai' || !state.mode) return { state, picked: null };
  const card = aiPick(state.remaining, state.mode, state.rng);
  const next = advance({
    ...state,
    aiTeam: [...state.aiTeam, card],
    remaining: state.remaining.filter((p) => p.id !== card.id),
  });
  return { state: next, picked: card };
}

export function draftResult(state: DraftState): DraftResult | null {
  if (state.phase !== 'ready' || !state.mode) return null;
  return {
    mode: state.mode,
    seed: state.seed,
    userTeam: [...state.userTeam],
    aiTeam: [...state.aiTeam],
  };
}

export function newSeedState(previousSeed: number, now: number = Date.now()): DraftState {
  return createDraftState(now === previousSeed ? now + 1 : now);
}
