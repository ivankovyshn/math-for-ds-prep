import type { ModuleId } from '../types.ts';
import { CATALOG, type LessonInfo } from './catalog.ts';

/**
 * The course map: every lesson with what is needed to list it, address it and decide whether it is open. The app
 * starts with this alone; lectures and questions are loaded module by module (see content.ts).
 */
export type { LessonInfo };

/** Every lesson with content, in path order. */
export const LESSONS: LessonInfo[] = CATALOG;

export const LESSON_BY_ID: Record<string, LessonInfo> = Object.fromEntries(LESSONS.map((l) => [l.id, l]));

export const lessonsOf = (moduleId: ModuleId) => LESSONS.filter((l) => l.moduleId === moduleId);

/** The lesson of every question, Extra practice included: tells a mistake's module without loading the question. */
export const LESSON_OF_QUESTION: Record<string, LessonInfo> = Object.fromEntries(
  LESSONS.flatMap((l) => [...l.questions, ...l.extra].map((id) => [id, l])),
);
