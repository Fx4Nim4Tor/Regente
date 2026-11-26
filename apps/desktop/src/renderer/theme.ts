/**
 * Tema claro/escuro. Padrão: o do sistema; a escolha manual fica no localStorage
 * (que pode falhar, e então o app só segue o sistema). Os tokens de cor estão em
 * `styles.css`; aqui ficam o estado e o tema do xterm, que não lê CSS.
 */
import { useSyncExternalStore } from 'react';
import type { ITheme } from '@xterm/xterm';

export type Theme = 'light' | 'dark';
const KEY = 'regente.theme';
const listeners = new Set<() => void>();

function stored(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

let current: Theme = stored() ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

export function setTheme(theme: Theme, remember = true): void {
  current = theme;
  document.documentElement.dataset['theme'] = theme;
  if (remember) {
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* sem armazenamento: vale só para esta sessão */
    }
  }
  window.regente.setTheme(theme);
  for (const fn of listeners) fn();
}

export function initTheme(): void {
  setTheme(current, false);
}

export function useTheme(): readonly [Theme, () => void] {
  const theme = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => current,
  );
  return [theme, () => setTheme(current === 'dark' ? 'light' : 'dark')];
}

const LIGHT: ITheme = {
  background: '#fbfbf9',
  foreground: '#24292f',
  cursor: '#24292f',
  cursorAccent: '#fbfbf9',
  selectionBackground: '#2f6df644',
  black: '#24292f',
  red: '#cf222e',
  green: '#116329',
  yellow: '#9a6700',
  blue: '#0550ae',
  magenta: '#8250df',
  cyan: '#1b7c83',
  white: '#6e7781',
  brightBlack: '#57606a',
  brightRed: '#a40e26',
  brightGreen: '#1a7f37',
  brightYellow: '#7d4e00',
  brightBlue: '#0969da',
  brightMagenta: '#6639ba',
  brightCyan: '#3192aa',
  brightWhite: '#8c959f',
};

const DARK: ITheme = { background: '#0d0e10', cursorAccent: '#0d0e10', selectionBackground: '#4c8dff55' };

export const xtermTheme = (theme: Theme): ITheme => (theme === 'dark' ? DARK : LIGHT);
