import { useSyncExternalStore } from 'react';

/** One light/dark theme for the whole software (intro, login, public portal, authority). Persisted in localStorage. */
export type Theme = 'dark' | 'light';
const KEY = 'pralay_theme';
const read = (): Theme => {
  try { return (localStorage.getItem(KEY) || localStorage.getItem('pralay_public_theme')) === 'light' ? 'light' : 'dark'; } catch { return 'dark'; }
};
let current: Theme = read();
const listeners = new Set<() => void>();
const apply = () => {
  const el = document.documentElement;
  el.classList.toggle('theme-light', current === 'light');
  el.classList.toggle('theme-dark', current === 'dark');
};
apply();

export function setTheme(v: Theme | ((p: Theme) => Theme)) {
  current = typeof v === 'function' ? v(current) : v;
  try { localStorage.setItem(KEY, current); localStorage.setItem('pralay_public_theme', current); } catch { /* storage unavailable */ }
  apply(); listeners.forEach(l => l());
}
export function useTheme(): [Theme, typeof setTheme] {
  const t = useSyncExternalStore(cb => { listeners.add(cb); return () => { listeners.delete(cb); }; }, () => current);
  return [t, setTheme];
}
