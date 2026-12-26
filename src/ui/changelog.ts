export const CHANGELOG_FILE = 'CHANGELOG.md';

export function changelogUrl(): string {
  return import.meta.env.BASE_URL + CHANGELOG_FILE;
}

export function createChangelogButton(): HTMLButtonElement {
  const overlay = document.createElement('div');
  overlay.className = 'changelog-overlay';
  overlay.dataset.changelogOverlay = 'true';
  overlay.hidden = true;
  const box = document.createElement('div');
  box.className = 'changelog-box';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'changelog-title');
  const head = document.createElement('div');
  head.className = 'changelog-head';
  const title = document.createElement('div');
  title.className = 'changelog-title';
  title.id = 'changelog-title';
  title.textContent = 'Changelog';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'hv-toolbar-btn';
  close.dataset.changelogClose = 'true';
  close.textContent = 'Close';
  head.append(title, close);
  const content = document.createElement('pre');
  content.className = 'changelog-content';
  content.dataset.changelogContent = 'true';
  box.append(head, content);
  overlay.append(box);
  document.body.append(overlay);

  const closeModal = (): void => {
    overlay.hidden = true;
  };
  close.addEventListener('click', closeModal);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeModal();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !overlay.hidden) closeModal();
  });

  async function load(): Promise<void> {
    try {
      const response = await fetch(changelogUrl());
      if (!response.ok) throw new Error('changelog fetch failed');
      content.textContent = await response.text();
    } catch {
      content.textContent = 'Changelog unavailable';
    }
  }

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'hv-toolbar-btn';
  btn.dataset.changelogOpen = 'true';
  btn.textContent = 'Changelog';
  btn.addEventListener('click', () => {
    overlay.hidden = false;
    content.textContent = '';
    void load();
  });
  return btn;
}
