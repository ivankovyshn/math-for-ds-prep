import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MistakeEntry } from '../types.ts';
import { RENAMED_QUESTIONS, SPLIT_LESSONS } from '../data/renamed.ts';

/**
 * Everything that describes a learner. This is the only state that is persisted.
 *
 * Migration note: the shape maps directly onto tables —
 *   profile(streak_count, last_active_date, theme)
 *   completed_nodes(node_key, best_correct, total, completed_at)   -- node_key: lesson:<id> | boss:<module>
 *   lectures_read(lesson_id, read_at)
 *   extra_unlocked(lesson_id, unlocked_at)
 *   mistakes(question_id, misses, correct_streak, last_missed_at)
 * To move to Supabase/PostgreSQL, replace the `persist` storage below with an
 * adapter that reads and writes these rows; the components do not need to change.
 */
export interface ProgressData {
  streakCount: number;
  /** Local date (YYYY-MM-DD) of the last finished session. */
  lastActiveDate: string | null;
  completedNodes: Record<string, { bestCorrect: number; total: number; completedAt: string }>;
  /** lessonId -> ISO time the lecture was first read to the end. */
  lecturesRead: Record<string, string>;
  /** lessonId -> ISO time Extra practice was opened by a Practice 1 with two or more mistakes. */
  extraUnlocked: Record<string, string>;
  mistakes: Record<string, MistakeEntry>;
  theme: 'dark' | 'light';
}

interface ProgressActions {
  /** Logs an answer. `inReview` answers can clear a mistake; others can only add one. */
  recordAnswer: (questionId: string, correct: boolean, inReview: boolean, seed?: number) => void;
  completeNode: (key: string, correct: number, total: number) => void;
  markLectureRead: (lessonId: string) => void;
  unlockExtra: (lessonId: string) => void;
  touchStreak: () => void;
  toggleTheme: () => void;
  importData: (data: ProgressData) => void;
  reset: () => void;
}

const initial: ProgressData = {
  streakCount: 0,
  lastActiveDate: null,
  completedNodes: {},
  lecturesRead: {},
  extraUnlocked: {},
  mistakes: {},
  theme: 'dark',
};

export const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const yesterday = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return localDate(d);
};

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
  return { ...d, completedNodes, lecturesRead, extraUnlocked, mistakes };
}

/**
 * Takes only the known fields of exported or synced progress (older files may carry exam results or XP), and
 * upgrades data saved before the lesson split (no `schema`, or below 4) like saved progress.
 */
export function cleanProgress(data: ProgressData & { schema?: number }): ProgressData {
  const { streakCount, lastActiveDate, completedNodes, lecturesRead, extraUnlocked, mistakes, theme } = data;
  const clean = { ...initial, streakCount: streakCount ?? 0, lastActiveDate: lastActiveDate ?? null, completedNodes: completedNodes ?? {}, lecturesRead: lecturesRead ?? {}, extraUnlocked: extraUnlocked ?? {}, mistakes: mistakes ?? {}, theme: theme ?? 'dark' };
  return (data.schema ?? 3) < 4 ? upgradeSplitLessons(clean) : clean;
}

/** Correct answers in a row (in Review) needed to clear a mistake. */
export const REVIEW_CLEAR_STREAK = 2;

export const useProgress = create<ProgressData & ProgressActions>()(
  persist(
    (set) => ({
      ...initial,

      recordAnswer: (questionId, correct, inReview, seed) =>
        set((s) => {
          const mistakes = { ...s.mistakes };
          const entry = mistakes[questionId];
          if (!correct) {
            mistakes[questionId] = {
              misses: (entry?.misses ?? 0) + 1,
              correctStreak: 0,
              lastMissedAt: new Date().toISOString(),
              ...(seed !== undefined && { seed }),
            };
          } else if (entry && inReview) {
            if (entry.correctStreak + 1 >= REVIEW_CLEAR_STREAK) delete mistakes[questionId];
            else mistakes[questionId] = { ...entry, correctStreak: entry.correctStreak + 1 };
          }
          return { mistakes };
        }),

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

      touchStreak: () =>
        set((s) => {
          const today = localDate();
          if (s.lastActiveDate === today) return {};
          return {
            lastActiveDate: today,
            streakCount: s.lastActiveDate === yesterday() ? s.streakCount + 1 : 1,
          };
        }),

      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),

      importData: (data) => set(cleanProgress(data)),

      reset: () => set((s) => ({ ...initial, theme: s.theme })),
    }),
    {
      name: 'mathds-progress',
      version: 5,
      // v1 was the entrance-exam trainer: its questions are gone, so only the streak and theme carry over.
      migrate: (persisted, version) => {
        const old = (persisted ?? {}) as Partial<ProgressData>;
        if (version < 2) return { ...initial, streakCount: old.streakCount ?? 0, lastActiveDate: old.lastActiveDate ?? null, theme: old.theme ?? 'dark' };
        // v3 retired the exam simulator: its results are dropped. v5 retired XP.
        const { examResults: _dropped, xp: _xp, ...rest } = old as Partial<ProgressData> & { examResults?: unknown; xp?: unknown };
        const data = { ...initial, ...rest };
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
export const PROGRESS_SCHEMA = 4;

export function exportProgress(): ProgressData & { schema: number } {
  const { streakCount, lastActiveDate, completedNodes, lecturesRead, extraUnlocked, mistakes, theme } = useProgress.getState();
  return { schema: PROGRESS_SCHEMA, streakCount, lastActiveDate, completedNodes, lecturesRead, extraUnlocked, mistakes, theme };
}

export function isProgressData(x: unknown): x is ProgressData {
  if (!x || typeof x !== 'object') return false;
  const d = x as Record<string, unknown>;
  return (
    typeof d.completedNodes === 'object' && d.completedNodes !== null &&
    typeof d.mistakes === 'object' && d.mistakes !== null
  );
}
