/**
 * Daily streak arithmetic on local dates (YYYY-MM-DD). A day counts when a practice session was finished on it;
 * the streak is the run of such days that ends today or yesterday (today's session may still be to come).
 */

export const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Parses YYYY-MM-DD as a local date at noon, so that adding days never trips over a DST change. */
export const parseDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

export const addDays = (s: string, n: number) => {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return localDate(d);
};

/** Days in a row that end on `end`, counting back through `days`. */
export function runEndingAt(days: ReadonlySet<string>, end: string): number {
  let n = 0;
  for (let d = end; days.has(d); d = addDays(d, -1)) n++;
  return n;
}

/** The longest run of consecutive days in `days`. */
export function longestRun(days: Iterable<string>): number {
  const set = new Set(days);
  let best = 0;
  for (const d of set) {
    if (set.has(addDays(d, -1))) continue; // not the first day of a run
    let n = 0;
    for (let x = d; set.has(x); x = addDays(x, 1)) n++;
    best = Math.max(best, n);
  }
  return best;
}

/** The days a saved streak stands for, for progress saved before days were recorded one by one. */
export function daysOfStreak(streakCount: number, lastActiveDate: string | null): string[] {
  if (!lastActiveDate || streakCount < 1) return [];
  return Array.from({ length: streakCount }, (_, i) => addDays(lastActiveDate, i - streakCount + 1));
}

/** Monday of the week that holds `day`. */
export function weekStart(day: string): string {
  const dow = (parseDate(day).getDay() + 6) % 7; // Monday = 0
  return addDays(day, -dow);
}
