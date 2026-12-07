import type { Lesson, ModuleId, Question } from '../types.ts';
import { LESSON_BY_ID, LESSON_OF_QUESTION } from './course.ts';

/**
 * Lectures and questions, loaded one module at a time when the learner opens something from it. Each module is a
 * separate file of the build, so the first visit downloads the course map (course.ts) and not the whole course.
 *
 * A view that shows a lecture or questions is put on screen only after `loadModules` for it has finished (App.tsx),
 * so inside the views the content is read without waiting, with `lessonContent` and `questionContent`.
 */
const LOADERS: Record<ModuleId, () => Promise<Lesson[]>> = {
  school: () => import('./lessons/school/index.ts').then((m) => m.school),
  intro: () => import('./lessons/intro/index.ts').then((m) => m.intro),
  linalg: () => import('./lessons/linalg/index.ts').then((m) => m.linalg),
  calculus: () => import('./lessons/calculus/index.ts').then((m) => m.calculus),
  probability: () => import('./lessons/probability/index.ts').then((m) => m.probability),
  statistics: () => import('./lessons/statistics/index.ts').then((m) => m.statistics),
  optimization: () => import('./lessons/optimization/index.ts').then((m) => m.optimization),
  programming: () => import('./lessons/programming/index.ts').then((m) => m.programming),
};

const lessons: Record<string, Lesson> = {};
const questions: Record<string, Question> = {};
const loading: Partial<Record<ModuleId, Promise<void>>> = {};

/** Loads a module's lectures and questions, once. A failed load (no connection) can be tried again. */
export function loadModule(moduleId: ModuleId): Promise<void> {
  return (loading[moduleId] ??= LOADERS[moduleId]().then(
    (loaded) => {
      for (const l of loaded) {
        lessons[l.id] = l;
        for (const q of [...l.questions, ...l.extra]) questions[q.id] = q;
      }
    },
    (e) => {
      delete loading[moduleId];
      throw e;
    },
  ));
}

export const loadModules = (moduleIds: Iterable<ModuleId>): Promise<void> => Promise.all([...new Set(moduleIds)].map(loadModule)).then(() => undefined);

/** Loads the modules of these lessons; ids the course does not know are skipped. */
export const loadLessons = (lessonIds: Iterable<string>) =>
  loadModules([...lessonIds].flatMap((id) => (Object.hasOwn(LESSON_BY_ID, id) ? [LESSON_BY_ID[id].moduleId] : [])));

/** Loads the modules of these questions; ids the course does not know are skipped. */
export const loadQuestions = (questionIds: Iterable<string>) =>
  loadModules([...questionIds].flatMap((id) => (Object.hasOwn(LESSON_OF_QUESTION, id) ? [LESSON_OF_QUESTION[id].moduleId] : [])));

/** A lesson with its lecture and questions. Its module must be loaded already. */
export function lessonContent(lessonId: string): Lesson {
  const lesson = lessons[lessonId];
  if (!lesson) throw new Error(`Lesson ${lessonId} is not loaded`);
  return lesson;
}

/** The same, or undefined while the module is not loaded. */
export const loadedLesson = (lessonId: string): Lesson | undefined => lessons[lessonId];

/** A question (Extra practice included), or undefined if the course has none with this id or its module is not loaded. */
export const questionContent = (questionId: string): Question | undefined => questions[questionId];
