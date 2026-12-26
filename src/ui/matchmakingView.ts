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

function renderShell(root: HTMLElement): HTMLElement {
  root.replaceChildren();
  const app = node('div', 'hv-app');
  app.append(node('h1', 'hv-title', 'HYPERVOLLEY'));
  root.append(app);
  return app;
}

export function renderStatus(root: HTMLElement, text: string): void {
  const app = renderShell(root);
  const banner = node('div', 'banner');
  banner.append(node('span', 'banner-text', text));
  app.append(banner);
}

export function renderError(root: HTMLElement, text: string, onBack: () => void): void {
  const app = renderShell(root);
  const message = node('div', 'room-error', text);
  message.dataset.matchError = 'true';
  app.append(message);
  const btn = node('button', 'room-btn', 'Main Menu');
  btn.type = 'button';
  btn.dataset.matchBack = 'true';
  btn.addEventListener('click', onBack);
  app.append(btn);
}

export function renderRoomPanel(root: HTMLElement, code: string, onCancel: () => void): void {
  const app = renderShell(root);
  const panel = node('section', 'room-panel');
  panel.dataset.roomPanel = 'true';
  panel.append(node('div', 'room-label', 'ROOM CODE'));
  const codeEl = node('div', 'room-code', code);
  codeEl.dataset.roomCode = 'true';
  panel.append(codeEl);
  const actions = node('div', 'room-actions');
  const copy = node('button', 'room-btn', 'Copy');
  copy.type = 'button';
  copy.dataset.copyCode = 'true';
  copy.addEventListener('click', () => {
    if (!navigator.clipboard) return;
    navigator.clipboard
      .writeText(code)
      .then(() => {
        copy.textContent = 'Copied';
      })
      .catch(() => undefined);
  });
  const open = node('button', 'room-btn', 'Open join screen in new tab');
  open.type = 'button';
  open.dataset.openJoin = 'true';
  open.addEventListener('click', () => {
    window.open(`${window.location.pathname}?join=${encodeURIComponent(code)}`, '_blank', 'noopener');
  });
  actions.append(copy, open);
  panel.append(actions);
  const status = node('div', 'room-status', 'Waiting for opponent...');
  status.dataset.pollStatus = 'true';
  panel.append(status);
  const cancel = node('button', 'room-btn', 'Cancel');
  cancel.type = 'button';
  cancel.dataset.cancelRoom = 'true';
  cancel.addEventListener('click', onCancel);
  panel.append(cancel);
  app.append(panel);
}
