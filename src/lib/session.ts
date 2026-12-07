import type { MistakeEntry, ModuleId, Question } from '../types.ts';
import { LESSON_BY_ID, LESSON_OF_QUESTION, lessonsOf } from '../data/course.ts';
import { lessonContent, loadLessons, loadModule, loadQuestions, questionContent } from '../data/content.ts';
import { REVIEW_QUESTIONS, TEST_QUESTIONS } from '../data/modules.ts';
import { variantOf } from './variants.ts';

// Every session loads the modules its questions come from before it is built (see data/content.ts), so the
// builders return promises; a session from one lesson needs one module, Mistakes and Review as many as they span.

/** Parametric questions get fresh numbers every time a session is built. */
const fresh = (qs: Question[]) => qs.map((q) => variantOf(q));

export function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const easiestFirst = (qs: Question[]) => fresh(([1, 2, 3] as const).flatMap((d) => shuffle(qs.filter((q) => q.difficulty === d))));

/** A lesson's practice: every question, easiest first, shuffled within a level. */
export async function buildLessonSession(lessonId: string): Promise<Question[]> {
  await loadLessons([lessonId]);
  return easiestFirst(lessonContent(lessonId).questions);
}

/** Extra practice (Practice 2): easiest first, like Practice 1. */
export async function buildExtraSession(lessonId: string): Promise<Question[]> {
  await loadLessons([lessonId]);
  return easiestFirst(lessonContent(lessonId).extra);
}

/** Module test: the harder questions of the module, spread over its lessons. */
export async function buildModuleTest(moduleId: ModuleId): Promise<Question[]> {
  await loadModule(moduleId);
  const pool = lessonsOf(moduleId).flatMap((l) => lessonContent(l.id).questions.filter((q) => q.difficulty >= 2));
  const groups: Record<string, Question[]> = {};
  for (const q of shuffle(pool)) (groups[q.lessonId] ??= []).push(q);
  const byLesson = Object.values(groups);
  // Round-robin over lessons so that every topic is represented.
  const picked: Question[] = [];
  for (let round = 0; picked.length < TEST_QUESTIONS && byLesson.some((l) => l.length > round); round++)
    for (const l of shuffle(byLesson)) if (l[round] && picked.length < TEST_QUESTIONS) picked.push(l[round]);
  return fresh(picked.sort((a, b) => a.difficulty - b.difficulty));
}

/**
 * Review: REVIEW_QUESTIONS questions from the lessons passed so far, spread evenly over them. With fewer
 * passed lessons than questions every lesson contributes about the same number; with more, a random
 * selection of lessons contributes one question each. A newly passed lesson joins the pool at once.
 */
export async function buildMixedReview(passedLessonIds: string[]): Promise<Question[]> {
  // The lessons are chosen first, from the course map, so that only their modules are loaded.
  const lessons = shuffle(passedLessonIds.filter((id) => Object.hasOwn(LESSON_BY_ID, id))).slice(0, REVIEW_QUESTIONS);
  if (!lessons.length) return [];
  await loadLessons(lessons);
  const per = Math.floor(REVIEW_QUESTIONS / lessons.length);
  const extraOne = REVIEW_QUESTIONS % lessons.length; // the first lessons of the shuffled list take one more
  const picked = lessons.flatMap((id, i) => {
    const lesson = lessonContent(id);
    const pool = [...lesson.questions, ...lesson.extra];
    const count = per + (i < extraOne ? 1 : 0);
    // If a lesson must give more questions than it has, only parametric questions come round again
    // (with new numbers); fixed questions are never repeated within one session.
    const out = shuffle(pool).slice(0, count);
    const again = pool.filter((q) => q.generate);
    while (out.length < count && again.length) out.push(...shuffle(again).slice(0, count - out.length));
    return out;
  });
  return fresh(shuffle(picked));
}

/**
 * Up to `limit` questions from the mistake queue, oldest mistakes first; only one module's when `moduleId` is
 * given. A parametric question comes back with the numbers that were missed until it is answered correctly
 * once, then with fresh numbers.
 */
export async function buildMistakes(mistakes: Record<string, MistakeEntry>, moduleId?: ModuleId, limit = 7): Promise<Question[]> {
  // The queue is cut from the course map, so that only the modules of these few questions are loaded.
  const queue = Object.entries(mistakes)
    .filter(([id]) => Object.hasOwn(LESSON_OF_QUESTION, id) && (!moduleId || LESSON_OF_QUESTION[id].moduleId === moduleId))
    .sort((a, b) => a[1].lastMissedAt.localeCompare(b[1].lastMissedAt))
    .slice(0, limit);
  await loadQuestions(queue.map(([id]) => id));
  return queue.flatMap(([id, m]) => {
    const q = questionContent(id);
    return q ? [variantOf(q, m.correctStreak === 0 ? m.seed : undefined)] : [];
  });
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
