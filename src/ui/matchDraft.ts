import { PLAYERS } from '../data/players';
import type { Mode } from '../draft/aiPick';
import { createCardEl } from './cardView';

export interface TeamDraftOptions {
  mode: Mode;
  seed: number;
  size: number;
  excludedIds?: readonly string[];
  excludedLabel?: string;
  prompt?: string;
  pickLabel: string;
  onComplete: (ids: string[]) => void;
}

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

export function mountTeamDraft(root: HTMLElement, options: TeamDraftOptions): void {
  const excluded = new Set(options.excludedIds ?? []);
  const picked: string[] = [];

  function choose(playerId: string): void {
    if (picked.length >= options.size || excluded.has(playerId) || picked.includes(playerId)) return;
    picked.push(playerId);
    render();
    if (picked.length >= options.size) options.onComplete([...picked]);
  }

  function render(): void {
    root.replaceChildren();
    const app = node('div', 'hv-app');
    app.append(node('h1', 'hv-title', 'HYPERVOLLEY'));
    const banner = node('div', 'banner user');
    const bannerText =
      picked.length >= options.size
        ? 'DRAFT COMPLETE'
        : options.prompt ?? `PICK ${picked.length + 1}/${options.size}`;
    banner.append(node('span', 'banner-text', bannerText));
    banner.append(node('span', 'banner-mode', options.mode));
    app.append(banner);
    if (excluded.size > 0) {
      const names = PLAYERS.filter((p) => excluded.has(p.id))
        .map((p) => p.nickname)
        .join(', ');
      app.append(node('div', 'ready-teams', `${options.excludedLabel ?? 'P1'}: ${names}`));
    }
    const grid = node('div', 'cards');
    for (const card of PLAYERS) {
      const isExcluded = excluded.has(card.id);
      const isPicked = picked.includes(card.id);
      grid.append(
        createCardEl(card, {
          pickedClass: isExcluded ? 'p1' : isPicked ? 'user' : undefined,
          pickLabel: isExcluded
            ? (options.excludedLabel ?? 'P1')
            : isPicked
              ? options.pickLabel
              : undefined,
          disabled: isExcluded || isPicked || picked.length >= options.size,
          onClick: () => choose(card.id),
        }),
      );
    }
    app.append(grid);
    const footer = node('footer', 'footer');
    footer.append(node('span', 'seed', `seed: ${options.seed}`));
    app.append(footer);
    root.append(app);
  }

  render();
}
