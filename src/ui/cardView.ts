import { ATTRIBUTES } from '../data/players';
import type { PlayerCard } from '../data/players';

const ATTR_SHORT = ['POW', 'SHT', 'RCH', 'JMP', 'SPD', 'RFX', 'PAS', 'STA'];

export interface CardOptions {
  pickedClass?: string;
  pickLabel?: string;
  highlight?: boolean;
  disabled?: boolean;
  onClick?: () => void;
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

export function createCardEl(card: PlayerCard, options: CardOptions = {}): HTMLButtonElement {
  const btn = node('button', 'card');
  btn.type = 'button';
  btn.dataset.id = card.id;
  if (options.pickedClass) btn.classList.add('picked', options.pickedClass);
  if (options.highlight) btn.classList.add('highlight');
  btn.disabled = Boolean(options.disabled);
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
  if (options.pickedClass && options.pickLabel) {
    btn.append(node('span', `pick-tag ${options.pickedClass}`, options.pickLabel));
  }
  if (options.onClick) btn.addEventListener('click', options.onClick);
  return btn;
}
