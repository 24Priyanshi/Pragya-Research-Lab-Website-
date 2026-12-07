/**
 * Theme provider, runtime half. This is the only code that writes
 * `data-theme` on <html>. The visual values live in src/styles/tokens.css.
 *
 *   getTheme()        'light' | 'dark' | 'system'  (the stored choice)
 *   getResolvedTheme() 'light' | 'dark'            (what is on screen)
 *   setTheme(choice)  store + apply
 *   toggleTheme()     flip between light and dark with one animation
 *   subscribe(cb)     called with the resolved theme after every change
 */

export type ThemeChoice = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const STORAGE_KEY = 'pragya-theme';
const DEFAULT_THEME: ThemeChoice = 'light';

const listeners = new Set<(theme: ResolvedTheme) => void>();
const media = () => window.matchMedia('(prefers-color-scheme: dark)');
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function isChoice(value: unknown): value is ThemeChoice {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function getTheme(): ThemeChoice {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isChoice(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

function resolve(choice: ThemeChoice): ResolvedTheme {
  if (choice === 'system') return media().matches ? 'dark' : 'light';
  return choice;
}

export function getResolvedTheme(): ResolvedTheme {
  return resolve(getTheme());
}

function applyTheme(theme: ResolvedTheme): void {
  document.documentElement.setAttribute('data-theme', theme);
  listeners.forEach((cb) => cb(theme));
}

/** Reads the transition length from the token file so the fallback never drifts from it. */
function transitionMs(): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--theme-transition');
  const value = parseFloat(raw);
  if (Number.isNaN(value)) return 0;
  return raw.trim().endsWith('ms') ? value : value * 1000;
}

function switchTheme(next: ResolvedTheme): void {
  const root = document.documentElement;
  if (root.getAttribute('data-theme') === next) return;

  if (reducedMotion()) {
    applyTheme(next);
    return;
  }

  if (typeof document.startViewTransition === 'function') {
    root.classList.add('theme-vt');
    const transition = document.startViewTransition(() => applyTheme(next));
    transition.finished.finally(() => root.classList.remove('theme-vt'));
    return;
  }

  // Fallback: one shared CSS transition on every element for exactly --theme-transition.
  root.classList.add('theme-switching');
  applyTheme(next);
  window.setTimeout(() => root.classList.remove('theme-switching'), transitionMs());
}

export function setTheme(choice: ThemeChoice): void {
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    /* storage unavailable: the choice lasts for this page view only */
  }
  switchTheme(resolve(choice));
}

export function toggleTheme(): void {
  setTheme(getResolvedTheme() === 'dark' ? 'light' : 'dark');
}

export function subscribe(callback: (theme: ResolvedTheme) => void): () => void {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

// Follow the operating system only while the visitor has chosen "system".
if (typeof window !== 'undefined') {
  media().addEventListener('change', () => {
    if (getTheme() === 'system') switchTheme(resolve('system'));
  });
}
