/** Formatting helpers. All dates and times are shown in the viewer's time zone. */

const DAY_MS = 86_400_000;

/** YYYY-MM-DD of a Date in the viewer's time zone. */
export function dateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const todayKey = () => dateKey(new Date());

/** Local midnight of a YYYY-MM-DD key. */
export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

export function addDays(key: string, days: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + days);
  return dateKey(d);
}

export const isDateKey = (v: string | null | undefined): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(fromKey(v).getTime());

/** "Today", "Tomorrow", "Yesterday" or "Wed 12 Dec". */
export function dayLabel(key: string, { long = false } = {}): string {
  const diff = Math.round((fromKey(key).getTime() - fromKey(todayKey()).getTime()) / DAY_MS);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return fromKey(key).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(long ? { year: 'numeric' } : {}),
  });
}

export function longDate(key: string): string {
  return fromKey(key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function time(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function shortDate(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function dateTime(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Plain date string from the API ("1992-01-11") → localized date without time-zone shifts. */
export function plainDate(value: string | null): string {
  if (!value || !isDateKey(value.slice(0, 10))) return value ?? '';
  return fromKey(value.slice(0, 10)).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "in 35 min", "in 3 h", "2 h ago". */
export function relative(iso: string | null, now = Date.now()): string {
  if (!iso) return '';
  const diff = new Date(iso).getTime() - now;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'short' });
  if (abs < 60_000) return diff >= 0 ? 'now' : 'just now';
  if (abs < 3_600_000) return rtf.format(Math.round(diff / 60_000), 'minute');
  if (abs < DAY_MS) return rtf.format(Math.round(diff / 3_600_000), 'hour');
  return rtf.format(Math.round(diff / DAY_MS), 'day');
}

export function secondsAgo(timestamp: number, now = Date.now()): string {
  if (!timestamp) return '';
  const s = Math.max(0, Math.round((now - timestamp) / 1000));
  if (s < 5) return 'just now';
  if (s < 60) return `${s}s ago`;
  return `${Math.round(s / 60)} min ago`;
}

const nf = new Intl.NumberFormat();
const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });

export const number = (n: number | null | undefined) => (n === null || n === undefined ? '–' : nf.format(n));
export const compactNumber = (n: number | null | undefined) =>
  n === null || n === undefined ? '–' : n >= 10_000 ? compact.format(n) : nf.format(n);

/** "2023" → "2022/23". */
export function seasonLabel(year: string | null | undefined): string {
  if (!year || !/^\d{4}$/.test(year)) return year ?? '';
  const end = Number(year);
  return `${end - 1}/${String(end).slice(2)}`;
}

/** € millions → "€39.4M". */
export function euroMillions(value: number | null): string {
  if (value === null) return '–';
  return value >= 1 ? `€${value.toFixed(1)}M` : `€${Math.round(value * 1000)}K`;
}

export function minutes(n: number): string {
  return `${nf.format(n)}'`;
}

export function initials(name: string): string {
  const parts = name.replace(/[^\p{L}\p{N}\s.]/gu, '').split(/[\s.]+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 3).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

const regionNames = (() => {
  try {
    return new Intl.DisplayNames(undefined, { type: 'region' });
  } catch {
    return null;
  }
})();

export function countryName(code: string | null): string | null {
  if (!code || code.length !== 2) return code;
  try {
    return regionNames?.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}
