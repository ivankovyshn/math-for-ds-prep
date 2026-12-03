import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MistakeEntry } from '../types.ts';
import { RENAMED_QUESTIONS, SPLIT_LESSONS } from '../data/renamed.ts';
import { addDays, daysOfStreak, localDate } from '../lib/streak.ts';

export { localDate };

/**
 * Everything that describes a learner. This is the only state that is persisted.
 *
 * Migration note: the shape maps directly onto tables —
 *   profile(streak_count, last_active_date, longest_streak, theme)
 *   active_days(day)
 *   completed_nodes(node_key, best_correct, total, completed_at)   -- node_key: lesson:<id> | boss:<module>
 *   lectures_read(lesson_id, read_at)
 *   extra_unlocked(lesson_id, unlocked_at)
 *   mistakes(question_id, misses, correct_streak, last_missed_at)
 *   mistakes_cleared(question_id, cleared_at)
 * To move to Supabase/PostgreSQL, replace the `persist` storage below with an
 * adapter that reads and writes these rows; the components do not need to change.
 */
export interface ProgressData {
  streakCount: number;
  /** Local date (YYYY-MM-DD) of the last finished session. */
  lastActiveDate: string | null;
  /** Every local date (YYYY-MM-DD) on which a session was finished, oldest first. */
  activeDays: string[];
  longestStreak: number;
  completedNodes: Record<string, { bestCorrect: number; total: number; completedAt: string }>;
  /** lessonId -> ISO time the lecture was first read to the end. */
  lecturesRead: Record<string, string>;
  /** lessonId -> ISO time Extra practice was opened by a Practice 1 with two or more mistakes. */
  extraUnlocked: Record<string, string>;
  mistakes: Record<string, MistakeEntry>;
  /**
   * questionId -> ISO time its mistake was last cleared in Review. Kept so that merging with an older copy (another
   * device, the profile) does not bring the mistake back; a miss after that time opens it again.
   */
  mistakesCleared: Record<string, string>;
  theme: 'dark' | 'light';
}

interface ProgressActions {
  /** Logs an answer. `inReview` answers can clear a mistake; others can only add one. */
  recordAnswer: (questionId: string, correct: boolean, inReview: boolean, seed?: number) => void;
  completeNode: (key: string, correct: number, total: number) => void;
  markLectureRead: (lessonId: string) => void;
  unlockExtra: (lessonId: string) => void;
  /** Counts today for the streak. Returns true when this is today's first finished session. */
  touchStreak: () => boolean;
  toggleTheme: () => void;
  importData: (data: ProgressData) => void;
  reset: () => void;
}

const initial: ProgressData = {
  streakCount: 0,
  lastActiveDate: null,
  activeDays: [],
  longestStreak: 0,
  completedNodes: {},
  lecturesRead: {},
  extraUnlocked: {},
  mistakes: {},
  mistakesCleared: {},
  theme: 'dark',
};

/** The synced part of a new learner's progress (everything but the theme). */
export function emptyProgress(): Omit<ProgressData, 'theme'> {
  const { theme: _theme, ...rest } = initial;
  return rest;
}

const yesterday = () => addDays(localDate(), -1);

/** Progress saved before days were recorded one by one has only the streak: its days are filled in from it. */
function withStreakHistory<T extends Partial<ProgressData>>(d: T): T & Pick<ProgressData, 'activeDays' | 'longestStreak'> {
  const streakCount = d.streakCount ?? 0;
  const activeDays = Array.isArray(d.activeDays) ? d.activeDays : daysOfStreak(streakCount, d.lastActiveDate ?? null);
  return { ...d, activeDays, longestStreak: Math.max(d.longestStreak ?? 0, streakCount) };
}

/**
 * Version 4 split five overloaded lessons in two. A learner who passed (or read) the original lesson keeps both
 * halves, so nothing they unlocked is locked again; saved mistakes follow questions that moved to the new half.
 */
export function upgradeSplitLessons(d: ProgressData): ProgressData {
  const completedNodes = { ...d.completedNodes };
  const lecturesRead = { ...d.lecturesRead };
  const extraUnlocked = { ...d.extraUnlocked };
  for (const [from, to] of Object.entries(SPLIT_LESSONS)) {
    const done = completedNodes[`lesson:${from}`];
    if (done && !completedNodes[`lesson:${to}`]) completedNodes[`lesson:${to}`] = done;
    if (lecturesRead[from] && !lecturesRead[to]) lecturesRead[to] = lecturesRead[from];
    if (extraUnlocked[from] && !extraUnlocked[to]) extraUnlocked[to] = extraUnlocked[from];
  }
  const mistakes: Record<string, MistakeEntry> = {};
  for (const [id, m] of Object.entries(d.mistakes)) mistakes[RENAMED_QUESTIONS[id] ?? id] = m;
  const mistakesCleared: Record<string, string> = {};
  for (const [id, t] of Object.entries(d.mistakesCleared)) mistakesCleared[RENAMED_QUESTIONS[id] ?? id] = t;
  return { ...d, completedNodes, lecturesRead, extraUnlocked, mistakes, mistakesCleared };
}

/**
 * Takes only the known fields of exported or synced progress (older files may carry exam results or XP), and
 * upgrades data saved before the lesson split (no `schema`, or below 4) like saved progress.
 */
export function cleanProgress(data: ProgressData & { schema?: number }): ProgressData {
  const { streakCount, lastActiveDate, activeDays, longestStreak, completedNodes, lecturesRead, extraUnlocked, mistakes, mistakesCleared, theme } = data;
  const clean = { ...initial, ...withStreakHistory({ streakCount: streakCount ?? 0, lastActiveDate: lastActiveDate ?? null, activeDays, longestStreak }), completedNodes: completedNodes ?? {}, lecturesRead: lecturesRead ?? {}, extraUnlocked: extraUnlocked ?? {}, mistakes: mistakes ?? {}, mistakesCleared: mistakesCleared ?? {}, theme: theme ?? 'dark' };
  return (data.schema ?? 3) < 4 ? upgradeSplitLessons(clean) : clean;
}

/** Correct answers in a row (in Review) needed to clear a mistake. */
export const REVIEW_CLEAR_STREAK = 2;

/**
 * The mistake queue after one answer: a miss opens (or renews) the question's mistake; in Review, correct answers
 * count towards clearing it, and clearing records when, so that a merge with an older copy cannot reopen it.
 */
export function answered(
  s: Pick<ProgressData, 'mistakes' | 'mistakesCleared'>,
  questionId: string,
  correct: boolean,
  inReview: boolean,
  seed?: number,
  now = new Date().toISOString(),
): Pick<ProgressData, 'mistakes' | 'mistakesCleared'> {
  const mistakes = { ...s.mistakes };
  const entry = mistakes[questionId];
  if (!correct) {
    mistakes[questionId] = { misses: (entry?.misses ?? 0) + 1, correctStreak: 0, lastMissedAt: now, ...(seed !== undefined && { seed }) };
    return { mistakes, mistakesCleared: s.mistakesCleared };
  }
  if (!entry || !inReview) return { mistakes: s.mistakes, mistakesCleared: s.mistakesCleared };
  if (entry.correctStreak + 1 < REVIEW_CLEAR_STREAK) {
    mistakes[questionId] = { ...entry, correctStreak: entry.correctStreak + 1 };
    return { mistakes, mistakesCleared: s.mistakesCleared };
  }
  delete mistakes[questionId];
  return { mistakes, mistakesCleared: { ...s.mistakesCleared, [questionId]: now } };
}

export const useProgress = create<ProgressData & ProgressActions>()(
  persist(
    (set, get) => ({
      ...initial,

      recordAnswer: (questionId, correct, inReview, seed) => set((s) => answered(s, questionId, correct, inReview, seed)),

      completeNode: (key, correct, total) =>
        set((s) => {
          const prev = s.completedNodes[key];
          return {
            completedNodes: {
              ...s.completedNodes,
              [key]: {
                bestCorrect: Math.max(prev?.bestCorrect ?? 0, correct),
                total,
                completedAt: prev?.completedAt ?? new Date().toISOString(),
              },
            },
          };
        }),

      markLectureRead: (lessonId) =>
        set((s) => (s.lecturesRead[lessonId] ? {} : { lecturesRead: { ...s.lecturesRead, [lessonId]: new Date().toISOString() } })),

      unlockExtra: (lessonId) =>
        set((s) => (s.extraUnlocked[lessonId] ? {} : { extraUnlocked: { ...s.extraUnlocked, [lessonId]: new Date().toISOString() } })),

      touchStreak: () => {
        const s = get();
        const today = localDate();
        if (s.lastActiveDate === today) return false;
        const streakCount = s.lastActiveDate === yesterday() ? s.streakCount + 1 : 1;
        set({
          lastActiveDate: today,
          streakCount,
          activeDays: s.activeDays.includes(today) ? s.activeDays : [...s.activeDays, today],
          longestStreak: Math.max(s.longestStreak, streakCount),
        });
        return true;
      },

      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),

      importData: (data) => set(cleanProgress(data)),

      reset: () => set((s) => ({ ...initial, theme: s.theme })),
    }),
    {
      name: 'mathds-progress',
      version: 6,
      // v1 was the entrance-exam trainer: its questions are gone, so only the streak and theme carry over.
      migrate: (persisted, version) => {
        const old = (persisted ?? {}) as Partial<ProgressData>;
        if (version < 2) return withStreakHistory({ ...initial, streakCount: old.streakCount ?? 0, lastActiveDate: old.lastActiveDate ?? null, theme: old.theme ?? 'dark', activeDays: undefined });
        // v3 retired the exam simulator: its results are dropped. v5 retired XP.
        const { examResults: _dropped, xp: _xp, ...rest } = old as Partial<ProgressData> & { examResults?: unknown; xp?: unknown };
        // v6 records the days of the streak.
        const data = withStreakHistory({ ...initial, ...rest, activeDays: rest.activeDays });
        // v4 split five lessons in two.
        return version < 4 ? upgradeSplitLessons(data) : data;
      },
    },
  ),
);

/** The streak shown to the user: it lapses if a whole day was skipped. */
export function currentStreak(s: Pick<ProgressData, 'streakCount' | 'lastActiveDate'>): number {
  if (!s.lastActiveDate) return 0;
  return s.lastActiveDate === localDate() || s.lastActiveDate === yesterday() ? s.streakCount : 0;
}

/** The saved-progress layout an export file follows (see importData). */
export const PROGRESS_SCHEMA = 5;

export function exportProgress(): ProgressData & { schema: number } {
  const { streakCount, lastActiveDate, activeDays, longestStreak, completedNodes, lecturesRead, extraUnlocked, mistakes, mistakesCleared, theme } = useProgress.getState();
  return { schema: PROGRESS_SCHEMA, streakCount, lastActiveDate, activeDays, longestStreak, completedNodes, lecturesRead, extraUnlocked, mistakes, mistakesCleared, theme };
}

export function isProgressData(x: unknown): x is ProgressData {
  if (!x || typeof x !== 'object') return false;
  const d = x as Record<string, unknown>;
  return (
    typeof d.completedNodes === 'object' && d.completedNodes !== null &&
    typeof d.mistakes === 'object' && d.mistakes !== null
  );
}
