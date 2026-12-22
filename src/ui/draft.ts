import { ATTRIBUTES, PLAYERS } from '../data/players';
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

export const AI_DELAY_MS = 300;
export const AI_HIGHLIGHT_MS = 450;

const MODES: readonly Mode[] = ['1v2', '2v2', '3v3'];
const ATTR_SHORT = ['POW', 'SHT', 'RCH', 'JMP', 'SPD', 'RFX', 'PAS', 'STA'];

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

export interface DraftHandle {
  getState(): DraftState;
}

export function mountDraft(root: HTMLElement, onComplete: (result: DraftResult) => void): DraftHandle {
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
    const btn = node('button', 'card');
    btn.type = 'button';
    btn.dataset.id = card.id;
    if (pickedBy) btn.classList.add('picked', pickedBy);
    if (highlight === card.id) btn.classList.add('highlight');
    btn.disabled = pickedBy !== null || state.phase !== 'draft' || state.turn !== 'user';
    const top = node('div', 'card-top');
    top.append(node('span', 'card-number', `#${card.number}`));
    top.append(node('span', 'card-nick', card.nickname));
    top.append(node('span', 'card-ovr', `OVR ${card.overall}`));
    btn.append(top);
    const attrs = node('div', 'attrs');
    ATTRIBUTES.forEach((attr, i) => {
      const cell = node('span', 'attr');
      cell.title = attr;
      cell.append(node('span', 'attr-k', ATTR_SHORT[i]));
      cell.append(node('span', 'attr-v', String(card.attrs[i])));
      attrs.append(cell);
    });
    btn.append(attrs);
    if (pickedBy) {
      const label = pickedBy === 'user' ? 'PICKED / YOU' : 'PICKED / AI';
      btn.append(node('span', `pick-tag ${pickedBy}`, label));
    }
    btn.addEventListener('click', () => choose(card.id));
    return btn;
  }

  function render(): void {
    root.replaceChildren();
    const app = node('div', 'hv-app');
    app.append(node('h1', 'hv-title', 'HYPERVOLLEY'));
    if (state.phase === 'mode-select' || !state.mode) {
      app.append(node('div', 'mode-label', 'SELECT MODE'));
      const row = node('div', 'mode-select');
      for (const mode of MODES) {
        const btn = node('button', 'mode-btn', mode);
        btn.type = 'button';
        btn.addEventListener('click', () => {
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
    root.append(app);
  }

  render();
  return { getState: () => state };
}
