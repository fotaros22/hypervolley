import { createChangelogButton } from './changelog';
import { createThemeButton, initTheme } from './theme';

export function mountToolbar(): void {
  initTheme();
  const bar = document.createElement('div');
  bar.className = 'hv-toolbar';
  bar.append(createThemeButton(), createChangelogButton());
  document.body.append(bar);
}
