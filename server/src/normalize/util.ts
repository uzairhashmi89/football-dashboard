import type { FormResult, MatchStatus, PlayerRole } from '@fd/shared';

/** Loosely typed upstream object. BeSoccer mixes strings, numbers and nulls freely. */
export type Raw = Record<string, unknown>;

export const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Array of records, tolerating `null`, objects keyed by index and other junk. */
export function records(v: unknown): Raw[] {
  if (Array.isArray(v)) return v.filter(isRecord);
  if (isRecord(v)) return Object.values(v).filter(isRecord);
  return [];
}

export function str(v: unknown): string | null {
  if (v === null || v === undefined || typeof v === 'object') return null;
  const s = String(v).trim();
  return s === '' ? null : s;
}

export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
  const n = typeof v === 'number' ? v : Number(String(v).trim());
  return Number.isFinite(n) ? n : null;
}

export const numOr = (v: unknown, fallback: number): number => num(v) ?? fallback;

export function bool(v: unknown): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return v === '1' || v.toLowerCase() === 'true';
  return false;
}

/** Score value: "x", "" and null mean "not played yet". */
export function goals(v: unknown): number | null {
  if (v === 'x' || v === 'X') return null;
  return num(v);
}

/** "2-1", "2 - 1", "x-x" → [2, 1] / [null, null]. */
export function parseResult(v: unknown): [number | null, number | null] {
  const s = str(v);
  if (!s) return [null, null];
  const m = /^\s*(\d+|x)\s*-\s*(\d+|x)\s*$/i.exec(s);
  if (!m) return [null, null];
  return [goals(m[1]), goals(m[2])];
}

/** Penalty shoot-out score; "" and 99 (documented "null" marker) mean none. */
export function penalties(home: unknown, away: unknown): { home: number; away: number } | null {
  const h = num(home);
  const a = num(away);
  if (h === null || a === null || h === 99 || a === 99) return null;
  if (h === 0 && a === 0) return null;
  return { home: h, away: a };
}

const STATUS: Record<number, MatchStatus> = {
  [-1]: 'scheduled',
  0: 'live',
  1: 'finished',
  2: 'postponed',
  3: 'extra_time',
  4: 'penalties',
  5: 'halftime',
};

export function matchStatus(code: unknown): { status: MatchStatus; statusCode: number | null } {
  const n = num(code);
  return { status: n === null ? 'unknown' : (STATUS[n] ?? 'unknown'), statusCode: n };
}

const ROLES: Record<string, PlayerRole> = { '1': 'GK', '2': 'DEF', '3': 'MID', '4': 'FWD' };
export const role = (v: unknown): PlayerRole | null => ROLES[str(v) ?? ''] ?? null;

export function form(v: unknown): FormResult[] {
  const s = str(v)?.toLowerCase() ?? '';
  return [...s].filter((c): c is FormResult => c === 'w' || c === 'd' || c === 'l');
}

/** Image URLs: force https (the CDN supports it) to avoid mixed-content warnings. */
export function img(v: unknown): string | null {
  const s = str(v);
  if (!s || !/^https?:\/\//i.test(s)) return null;
  return s.replace(/^http:\/\//i, 'https://');
}

export function hexColor(v: unknown): string | null {
  const s = str(v)?.replace(/^#/, '');
  return s && /^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(s) ? `#${s.toLowerCase()}` : null;
}

export function upperCode(v: unknown): string | null {
  const s = str(v);
  return s ? s.toUpperCase() : null;
}

export function website(v: unknown): string | null {
  const s = str(v);
  if (!s) return null;
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}
