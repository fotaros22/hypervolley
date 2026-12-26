import { buildSummaryRows, formatTopPerformer, pickTopPerformer } from './matchStats';
import type { MatchResult } from './runMatch';

export interface SummaryHandlers {
  onDraftAgain: () => void;
  onNewSeed: () => void;
  onMainMenu: () => void;
}

export interface SummaryHandle {
  destroy(): void;
}

const HEADERS = ['NICKNAME', 'NUMBER', 'GOALS', 'ASSISTS', 'SAVES', 'RATING /10'];
const BRANDING = 'Made by Fotius · φ';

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

export function mountSummary(
  container: HTMLElement,
  result: MatchResult,
  handlers: SummaryHandlers,
): SummaryHandle {
  const card = node('section', 'summary-card');
  card.dataset.summary = 'card';
  const head = node('div', 'summary-head');
  head.append(node('div', 'summary-label', 'FINAL SCORE'));
  const labels = result.labels;
  const score = node('div', 'summary-score');
  score.append(node('span', 'summary-team user', labels?.user ?? 'user'));
  score.append(document.createTextNode(' '));
  score.append(node('span', 'summary-score-num', String(result.score.user)));
  score.append(document.createTextNode(' - '));
  score.append(node('span', 'summary-score-num', String(result.score.ai)));
  score.append(document.createTextNode(' '));
  score.append(node('span', 'summary-team ai', labels?.ai ?? 'ai'));
  head.append(score);
  card.append(head);

  const rows = buildSummaryRows(result);
  const topPerformer = node('div', 'summary-top-performer', formatTopPerformer(pickTopPerformer(rows), labels));
  topPerformer.dataset.topPerformer = 'true';
  card.append(topPerformer);

  const tableWrap = node('div', 'summary-table-wrap');
  const table = node('table', 'summary-table');
  const thead = node('thead', '');
  const headerRow = node('tr', '');
  for (const label of HEADERS) headerRow.append(node('th', '', label));
  thead.append(headerRow);
  table.append(thead);
  const tbody = node('tbody', '');
  for (const row of rows) {
    const tr = node('tr', `summary-row ${row.team}`);
    tr.dataset.player = row.id;
    tr.append(node('td', 'summary-nick', row.nickname));
    tr.append(node('td', 'summary-cell', String(row.number)));
    tr.append(node('td', 'summary-cell', String(row.goals)));
    tr.append(node('td', 'summary-cell', String(row.assists)));
    tr.append(node('td', 'summary-cell', String(row.saves)));
    tr.append(node('td', 'summary-rating', row.rating.toFixed(1)));
    tbody.append(tr);
  }
  table.append(tbody);
  tableWrap.append(table);
  card.append(tableWrap);

  const actions = node('div', 'summary-actions');
  const draftAgain = node('button', 'summary-btn', 'Draft again');
  draftAgain.type = 'button';
  draftAgain.dataset.draftAgain = 'true';
  draftAgain.addEventListener('click', handlers.onDraftAgain);
  const mainMenu = node('button', 'summary-btn', 'Main Menu');
  mainMenu.type = 'button';
  mainMenu.dataset.mainMenu = 'true';
  mainMenu.addEventListener('click', handlers.onMainMenu);
  const newSeed = node('button', 'summary-btn summary-primary', 'New seed');
  newSeed.type = 'button';
  newSeed.dataset.newSeed = 'true';
  newSeed.addEventListener('click', handlers.onNewSeed);
  actions.append(draftAgain, mainMenu, newSeed);
  card.append(actions);
  card.append(node('div', 'hv-branding summary-branding', BRANDING));

  container.append(card);
  return { destroy: () => card.remove() };
}
