import { PLAYERS } from '../data/players';
import type { PlayerCard } from '../data/players';
import { MODE_SIZES } from '../draft/aiPick';
import type { DraftResult, Mode } from '../draft/aiPick';
import {
  createDraftState,
  draftResult,
  newSeedState,
  pickAiCard,
  pickHumanCard,
  startDraft,
} from '../draft/state';
import type { DraftState } from '../draft/state';
import { createCardEl } from './cardView';
import { createJoinInput } from './joinInput';

export const AI_DELAY_MS = 300;
export const AI_HIGHLIGHT_MS = 450;
export const BRANDING = 'Made by Fotius · φ';

const MODES: readonly Mode[] = ['1v2', '2v2', '3v3'];

function node<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

export interface DraftHandle { getState(): DraftState; }

export interface DraftOptions {
  onMatchmaking?: (mode: Mode, seed: number) => void;
  onJoin?: (code: string) => void;
}

export function mountDraft(
  root: HTMLElement,
  onComplete: (result: DraftResult) => void,
  options: DraftOptions = {},
): DraftHandle {
  let state = createDraftState();
  let timer: number | undefined;
  let highlight: string | null = null;
  let delivered = false;

  function clearTimer(): void {
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timer = undefined;
    }
  }

  function deliver(): void {
    const result = draftResult(state);
    if (result && !delivered) {
      delivered = true;
      onComplete(result);
    }
  }

  function choose(playerId: string): void {
    if (state.phase !== 'draft' || state.turn !== 'user') return;
    const next = pickHumanCard(state, playerId);
    if (next === state) return;
    state = next;
    render();
    if (state.phase === 'ready') deliver();
    else scheduleAi();
  }

  function scheduleAi(): void {
    clearTimer();
    if (state.phase !== 'draft' || state.turn !== 'ai') return;
    timer = window.setTimeout(() => {
      timer = undefined;
      const result = pickAiCard(state);
      state = result.state;
      if (!result.picked) {
        render();
        return;
      }
      highlight = result.picked.id;
      render();
      timer = window.setTimeout(() => {
        timer = undefined;
        highlight = null;
        render();
        if (state.phase === 'ready') deliver();
        else scheduleAi();
      }, AI_HIGHLIGHT_MS);
    }, AI_DELAY_MS);
  }

  function cardEl(card: PlayerCard): HTMLButtonElement {
    const pickedBy = state.userTeam.some((p) => p.id === card.id)
      ? 'user'
      : state.aiTeam.some((p) => p.id === card.id)
        ? 'ai'
        : null;
    return createCardEl(card, {
      pickedClass: pickedBy ?? undefined,
      pickLabel: pickedBy === 'user' ? 'PICKED / YOU' : pickedBy === 'ai' ? 'PICKED / AI' : undefined,
      highlight: highlight === card.id,
      disabled: pickedBy !== null || state.phase !== 'draft' || state.turn !== 'user',
      onClick: () => choose(card.id),
    });
  }

  function modeRow(kind: 'ai' | 'matchmaking', label: string): void {
    const app = root.querySelector('.hv-app');
    if (!app) return;
    app.append(node('div', 'mode-label', label));
    const row = node('div', 'mode-select');
    for (const mode of MODES) {
      const btn = node('button', 'mode-btn', mode);
      btn.type = 'button';
      btn.dataset.mode = mode;
      if (kind === 'matchmaking') btn.dataset.matchmaking = 'true';
      btn.addEventListener('click', () => {
        if (kind === 'matchmaking' && options.onMatchmaking) {
          clearTimer();
          options.onMatchmaking(mode, state.seed);
          return;
        }
        clearTimer();
        state = startDraft(state, mode);
        highlight = null;
        delivered = false;
        render();
        scheduleAi();
      });
      row.append(btn);
    }
    app.append(row);
  }

  function render(): void {
    root.replaceChildren();
    const app = node('div', 'hv-app');
    app.append(node('h1', 'hv-title', 'HYPERVOLLEY'));
    root.append(app);
    if (state.phase === 'mode-select' || !state.mode) {
      modeRow('ai', 'SELECT MODE');
      if (options.onMatchmaking) modeRow('matchmaking', 'MATCHMAKING');
      if (options.onJoin) app.append(createJoinInput(options.onJoin));
    } else {
      const sizes = MODE_SIZES[state.mode];
      let bannerClass = 'banner';
      let bannerText: string;
      if (state.phase === 'ready') {
        bannerClass += ' ready';
        bannerText = 'DRAFT COMPLETE';
      } else {
        const turn = state.turn ?? 'user';
        const count = turn === 'user' ? state.userTeam.length : state.aiTeam.length;
        const total = turn === 'user' ? sizes.user : sizes.ai;
        bannerClass += ` ${turn}`;
        bannerText = `${turn === 'user' ? 'YOUR PICK' : 'AI PICK'} ${count + 1}/${total}`;
      }
      const banner = node('div', bannerClass);
      banner.append(node('span', 'banner-text', bannerText));
      banner.append(node('span', 'banner-mode', state.mode));
      app.append(banner);
      if (state.phase === 'ready') {
        const user = state.userTeam.map((p) => p.nickname).join(', ');
        const ai = state.aiTeam.map((p) => p.nickname).join(', ');
        app.append(node('div', 'ready-teams', `YOU: ${user}  |  AI: ${ai}`));
      }
    }
    const grid = node('div', 'cards');
    for (const card of PLAYERS) grid.append(cardEl(card));
    app.append(grid);
    const footer = node('footer', 'footer');
    footer.append(node('span', 'seed', `seed: ${state.seed}`));
    const newBtn = node('button', 'new-seed', 'new seed');
    newBtn.type = 'button';
    newBtn.addEventListener('click', () => {
      clearTimer();
      state = newSeedState(state.seed);
      highlight = null;
      delivered = false;
      render();
    });
    footer.append(newBtn);
    app.append(footer);
    if (state.phase === 'mode-select' || !state.mode) {
      app.append(node('div', 'hv-branding draft-branding', BRANDING));
    }
  }

  render();
  return { getState: () => state };
}
