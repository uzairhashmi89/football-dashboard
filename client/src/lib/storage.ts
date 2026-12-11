/** Small localStorage helpers that never throw (private mode, quota...). */
export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

export const LAST_COMPETITION_KEY = 'fd.lastCompetition';
export const THEME_KEY = 'fd.theme';
