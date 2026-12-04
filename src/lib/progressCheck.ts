import { PROGRESS_SCHEMA, cleanProgress, type ProgressData } from '../store/useProgress.ts';

/**
 * Checks progress that comes from outside this browser (an imported file, the profile copy) before it replaces or
 * joins the progress here: every field must have the type and form the course writes, so that a damaged file
 * cannot break the dashboard, Mistakes or Review. Unknown fields and ids are left alone: older files carry
 * retired fields, and a newer version of the course may know lessons and questions this one does not.
 */

/** A long-time learner's export is a few dozen kB; anything this large is not one. */
export const MAX_FILE_BYTES = 1_000_000;

type Raw = Record<string, unknown>;
const isObject = (x: unknown): x is Raw => !!x && typeof x === 'object' && !Array.isArray(x);
const isCount = (x: unknown, min = 0): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= 1_000_000;
/** A local date, YYYY-MM-DD, that exists in the calendar. */
function isDay(x: unknown): x is string {
  if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const d = new Date(`${x}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(x);
}
/** A moment, as toISOString writes it. */
const isTime = (x: unknown): x is string => typeof x === 'string' && x.length <= 40 && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(x) && !Number.isNaN(Date.parse(x));
const isId = (k: string) => k.length > 0 && k.length <= 100;
const NODE = /^(lesson|boss):[\w-]{1,64}$/;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export interface ProgressCheck {
  /** What is wrong, in words a learner can read; empty if nothing. */
  problems: string[];
  /** The progress without the faulty parts. */
  data: Partial<ProgressData> & { schema?: number };
}

export function checkProgress(x: unknown): ProgressCheck {
  const problems: string[] = [];
  if (!isObject(x)) return { problems: ['it holds no progress'], data: {} };
  const out: Raw = { ...x };

  /** Keeps the entries of a record that pass `ok`; counts the others. */
  const entries = (field: string, ok: (id: string, v: unknown) => boolean) => {
    const value = x[field];
    if (value === undefined) return;
    if (!isObject(value)) {
      problems.push(`${field} is not a list of entries`);
      delete out[field];
      return;
    }
    const kept = Object.entries(value).filter(([id, v]) => ok(id, v));
    const faulty = Object.keys(value).filter((id) => !kept.some(([k]) => k === id));
    if (faulty.length) problems.push(`${plural(faulty.length, 'entry', 'entries')} in ${field} cannot be read (the first: "${faulty[0].slice(0, 40)}")`);
    out[field] = Object.fromEntries(kept);
  };
  const field = (name: string, ok: (v: unknown) => boolean, what: string) => {
    if (x[name] === undefined || ok(x[name])) return;
    problems.push(`${name} ${what}`);
    delete out[name];
  };

  field('schema', (v) => isCount(v, 1), 'is not a layout version');
  field('streakCount', isCount, 'is not a whole number');
  field('longestStreak', isCount, 'is not a whole number');
  field('lastActiveDate', (v) => v === null || isDay(v), 'is not a date');
  field('theme', (v) => v === 'dark' || v === 'light', 'is neither dark nor light');
  if (x.activeDays !== undefined) {
    if (!Array.isArray(x.activeDays)) {
      problems.push('activeDays is not a list of dates');
      delete out.activeDays;
    } else {
      const days = x.activeDays.filter(isDay);
      if (days.length < x.activeDays.length) problems.push(`${plural(x.activeDays.length - days.length, 'day')} in activeDays ${x.activeDays.length - days.length === 1 ? 'is' : 'are'} not a date`);
      out.activeDays = [...new Set(days)].sort();
    }
  }
  entries('completedNodes', (id, v) => NODE.test(id) && isObject(v) && isCount(v.bestCorrect) && isCount(v.total) && isTime(v.completedAt));
  entries('mistakes', (id, v) => isId(id) && isObject(v) && isCount(v.misses, 1) && isCount(v.correctStreak) && isTime(v.lastMissedAt) && (v.seed === undefined || Number.isFinite(v.seed)));
  for (const name of ['lecturesRead', 'extraUnlocked', 'mistakesCleared']) entries(name, (id, v) => isId(id) && isTime(v));

  return { problems, data: out as ProgressCheck['data'] };
}

export type FileCheck = { ok: true; data: ProgressData; summary: string } | { ok: false; reason: string };

/**
 * Reads an exported progress file. A file with anything wrong is refused as a whole, so that an import either
 * replaces the progress with a sound copy or changes nothing.
 */
export function readProgressFile(text: string, size = text.length): FileCheck {
  const no = (why: string): FileCheck => ({ ok: false, reason: `This file cannot be imported: ${why}. The progress here was not changed.` });
  if (size > MAX_FILE_BYTES || text.length > MAX_FILE_BYTES) return no('it is too large to be a progress export');
  let x: unknown;
  try {
    x = JSON.parse(text);
  } catch {
    return no('it is not a Math Foundations of Data Science progress export');
  }
  if (!isObject(x) || !('completedNodes' in x) || !('mistakes' in x)) return no('it is not a Math Foundations of Data Science progress export');
  if (isCount(x.schema) && x.schema > PROGRESS_SCHEMA) return no('it was exported by a newer version of the course. Reload this page to get that version, then import it again');
  const first = checkProgress(x);
  if (first.problems.length) return no(described(first.problems));
  // Older layouts are upgraded (lessons split since); the result is checked again.
  const data = cleanProgress(first.data as ProgressData & { schema?: number });
  const again = checkProgress(data);
  if (again.problems.length) return no(described(again.problems));
  return { ok: true, data, summary: summary(data) };
}

const described = (problems: string[]) => `it is damaged. ${capital(problems[0])}${problems.length > 1 ? `, and ${plural(problems.length - 1, 'more problem')}` : ''}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What a file holds, for the learner to recognise it before it replaces their progress. */
function summary(d: ProgressData): string {
  const lessons = Object.keys(d.completedNodes).filter((k) => k.startsWith('lesson:')).length;
  const tests = Object.keys(d.completedNodes).length - lessons;
  const parts = [
    plural(lessons, 'lesson') + ' passed',
    ...(tests ? [plural(tests, 'module test') + ' passed'] : []),
    plural(Object.keys(d.lecturesRead).length, 'lecture') + ' read',
    plural(Object.keys(d.mistakes).length, 'open mistake'),
    plural(d.activeDays.length, 'day') + ' practised' + (d.lastActiveDate ? `, the last on ${d.lastActiveDate}` : ''),
  ];
  return parts.join(', ');
}
