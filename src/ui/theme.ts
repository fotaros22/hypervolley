export const THEME_KEY = 'hv.theme';
export type Theme = 'light' | 'dark';

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function initialTheme(): Theme {
  return storedTheme() ?? systemTheme();
}

export function applyTheme(theme: Theme): void {
  document.body.dataset.theme = theme;
  window.dispatchEvent(new Event('hv-themechange'));
}

export function initTheme(): Theme {
  const theme = initialTheme();
  document.body.dataset.theme = theme;
  return theme;
}

export function createThemeButton(): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'hv-toolbar-btn';
  btn.dataset.themeToggle = 'true';
  const sync = (): void => {
    btn.textContent = document.body.dataset.theme === 'dark' ? 'Dark' : 'Light';
  };
  sync();
  btn.addEventListener('click', () => {
    const next: Theme = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      void 0;
    }
    applyTheme(next);
    sync();
  });
  return btn;
}
