import type { Lesson, ModuleId } from '../types.ts';
import { school } from './lessons/school/index.ts';
import { intro } from './lessons/intro/index.ts';
import { calculus } from './lessons/calculus/index.ts';
import { linalg } from './lessons/linalg/index.ts';
import { probability } from './lessons/probability/index.ts';
import { statistics } from './lessons/statistics/index.ts';
import { optimization } from './lessons/optimization/index.ts';
import { programming } from './lessons/programming/index.ts';

/**
 * The whole course in one piece: every lesson with its lecture and questions, in path order. For the checks in
 * scripts/ and the author's page (#all) only. The app itself starts from the course map (course.ts) and loads
 * lectures and questions module by module (content.ts); importing this file there would put the whole course
 * back into the first download (scripts/state-test.mjs checks that nothing does).
 *
 * A lesson file holds the lecture and its practice questions together. See README.md for the format.
 */
export const LESSONS: Lesson[] = [...school, ...intro, ...linalg, ...calculus, ...probability, ...statistics, ...optimization, ...programming];

export const LESSON_BY_ID: Record<string, Lesson> = Object.fromEntries(LESSONS.map((l) => [l.id, l]));

export const lessonsOf = (moduleId: ModuleId) => LESSONS.filter((l) => l.moduleId === moduleId);

/** Practice 1 questions: the pool for module tests and Review. */
export const QUESTIONS = LESSONS.flatMap((l) => l.questions);

/** Every question, Extra practice included, for looking up mistakes. */
export const ALL_QUESTIONS = LESSONS.flatMap((l) => [...l.questions, ...l.extra]);

export const QUESTION_BY_ID = Object.fromEntries(ALL_QUESTIONS.map((q) => [q.id, q]));
