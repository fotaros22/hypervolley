import { parseRoomCodeInput } from './matchmaking';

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

export function createJoinInput(onJoin: (code: string) => void): HTMLElement {
  const section = node('section', 'join-room');
  section.dataset.joinRoom = 'true';
  section.append(node('div', 'mode-label', 'Join a room'));
  const row = node('div', 'join-row');
  const input = node('input', 'join-input');
  input.id = 'join-code';
  input.type = 'text';
  input.maxLength = 6;
  input.placeholder = 'Enter code';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('aria-label', 'Room code');
  const btn = node('button', 'mode-btn join-btn', 'Join');
  btn.type = 'button';
  btn.dataset.joinBtn = 'true';
  btn.disabled = true;
  const submit = (): void => {
    const code = parseRoomCodeInput(input.value);
    if (!code) return;
    onJoin(code);
  };
  const sync = (): void => {
    btn.disabled = input.value.trim().length === 0;
  };
  input.addEventListener('input', () => {
    input.value = input.value.toUpperCase();
    sync();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    }
  });
  btn.addEventListener('click', submit);
  row.append(input, btn);
  section.append(row);
  return section;
}
