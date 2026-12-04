import type { ModuleId } from '../types.ts';
import { MODULES } from '../data/modules.ts';
import { LESSON_BY_ID, lessonsOf } from '../data/questions.ts';
import type { ProgressData } from '../store/useProgress.ts';
import { lessonAccess, testAccess, type TesterOpen } from './access.ts';
import type { Place } from './place.ts';

/** What the dashboard's Start / Continue card leads to. */
export type NextStep =
  /** `section` counts from 0; `resume`: the lecture was started in this browser, so it continues where it was left. */
  | { kind: 'lecture'; lessonId: string; section: number; resume: boolean }
  | { kind: 'practice' | 'extra'; lessonId: string }
  | { kind: 'test'; moduleId: ModuleId };

type Progress = Pick<ProgressData, 'completedNodes' | 'lecturesRead' | 'extraUnlocked'>;

/**
 * The learner's next step: the lesson last worked on in this browser if it is not passed yet, else the next
 * lesson (or module test) after it in the same module, else the first open one in the course. Null once
 * everything open is passed.
 */
export function nextStep(p: Progress, place: Place | null, testerOpen: TesterOpen): NextStep | null {
  const stepIn = (lessonId: string): NextStep => {
    const a = lessonAccess(lessonId, p, testerOpen);
    if (!a.read) {
      const resume = place?.lessonId === lessonId;
      return { kind: 'lecture', lessonId, section: resume ? Math.min(place.section, LESSON_BY_ID[lessonId].lecture.length - 1) : 0, resume };
    }
    return { kind: a.extra ? 'extra' : 'practice', lessonId };
  };
  /** The first lesson of the module (from `after` on) that is open and not passed, or its test once they all are. */
  const inModule = (moduleId: ModuleId, after = -1): NextStep | null => {
    const lessons = lessonsOf(moduleId);
    for (const l of lessons.slice(after + 1)) {
      const a = lessonAccess(l.id, p, testerOpen);
      if (!a.passed && a.unlocked) return stepIn(l.id);
    }
    const test = testAccess(moduleId, p, testerOpen);
    return lessons.length && test.earned && !test.best ? { kind: 'test', moduleId } : null;
  };

  const here = place && Object.hasOwn(LESSON_BY_ID, place.lessonId) ? LESSON_BY_ID[place.lessonId] : null;
  if (here) {
    const a = lessonAccess(here.id, p, testerOpen);
    if (a.unlocked && !a.passed) return stepIn(here.id);
    const next = inModule(here.moduleId, lessonsOf(here.moduleId).findIndex((l) => l.id === here.id));
    if (next) return next;
  }
  for (const m of MODULES) {
    const next = inModule(m.id);
    if (next) return next;
  }
  return null;
}
