/**
 * The API returns kick-off times as wall-clock values ("2023/03/14", "20", "45")
 * in the time zone of the request. These helpers turn them into UTC ISO strings.
 */

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone || timeZone.length > 64) return false;
  try {
    formatterFor(timeZone);
    return true;
  } catch {
    return false;
  }
}

/** Offset (ms) of `timeZone` from UTC at the given instant. */
function offsetMs(utcMs: number, timeZone: string): number {
  const parts = formatterFor(timeZone).formatToParts(new Date(utcMs));
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** Wall-clock time in `timeZone` → UTC ISO string. Handles DST transitions. */
export function zonedToUtcIso(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): string | null {
  const guess = Date.UTC(year, month - 1, day, hour, minute, second);
  if (!Number.isFinite(guess)) return null;
  const first = offsetMs(guess, timeZone);
  let utc = guess - first;
  const second_ = offsetMs(utc, timeZone);
  if (second_ !== first) utc = guess - second_;
  return new Date(utc).toISOString();
}

const DATE_TIME = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/;

/**
 * Parses "2023-03-17 21:00:00", "2023/03/17" (+ optional separate hour/minute)
 * as a wall-clock time in `timeZone`.
 */
export function wallClockToIso(
  dateTime: unknown,
  timeZone: string,
  hour?: unknown,
  minute?: unknown,
): string | null {
  if (typeof dateTime !== 'string') return null;
  const m = DATE_TIME.exec(dateTime.trim());
  if (!m) return null;
  const h = m[4] !== undefined ? Number(m[4]) : Number(hour ?? 0);
  const mi = m[5] !== undefined ? Number(m[5]) : Number(minute ?? 0);
  const s = m[6] !== undefined ? Number(m[6]) : 0;
  if (![h, mi, s].every(Number.isFinite)) return null;
  return zonedToUtcIso(Number(m[1]), Number(m[2]), Number(m[3]), h, mi, s, timeZone);
}

/** "2023-02-11 15:15:00" in UTC → ISO. */
export const utcToIso = (dateTime: unknown) => wallClockToIso(dateTime, 'UTC');

/** YYYY-MM-DD for "now" in a time zone. */
export function todayIn(timeZone: string, now = new Date()): string {
  const parts = formatterFor(timeZone).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}
