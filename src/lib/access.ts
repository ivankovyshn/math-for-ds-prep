import type { ModuleId } from '../types.ts';
import { MODULE_BY_ID, lessonKey, testKey } from '../data/modules.ts';
import { LESSON_BY_ID, lessonsOf } from '../data/questions.ts';
import type { ProgressData } from '../store/useProgress.ts';

/**
 * Which lessons and module tests are open: shown by the dashboard, and checked when an address (a reload, a
 * bookmark, Back) leads straight to one.
 */
type Progress = Pick<ProgressData, 'completedNodes' | 'lecturesRead' | 'extraUnlocked'>;
/** Whether a node the rules keep locked was opened for testing on this device (see tester.ts). */
export type TesterOpen = (key: string) => boolean;

export function lessonAccess(lessonId: string, p: Progress, testerOpen: TesterOpen) {
  const lesson = LESSON_BY_ID[lessonId];
  const lessons = lessonsOf(lesson.moduleId);
  const li = lessons.findIndex((l) => l.id === lessonId);
  const passed = p.completedNodes[lessonKey(lessonId)];
  // A passed lesson stays open even if an earlier one is not passed (possible after a testing unlock).
  const earned = li === 0 || !!MODULE_BY_ID[lesson.moduleId].freeOrder || !!passed || !!p.completedNodes[lessonKey(lessons[li - 1].id)];
  const forTesting = !earned && testerOpen(lessonKey(lessonId)); // TESTER: lecture, practice and extra all open
  const read = !!p.lecturesRead[lessonId];
  const extra = !!p.extraUnlocked[lessonId] && lesson.extra.length > 0;
  // A started lesson stays open too. Testing unlocks stay on their own device, while the lecture read and the
  // practice that follow it come with the progress to every device signed in to the profile.
  const started = read || !!p.extraUnlocked[lessonId];
  const unlocked = earned || started || forTesting;
  return {
    passed,
    earned,
    forTesting,
    read,
    extra,
    unlocked,
    /** Practice opens once the lecture is read. */
    practice: unlocked && (read || forTesting),
    /** Extra practice opens after a practice with too many mistakes. */
    extraPractice: unlocked && lesson.extra.length > 0 && (extra || forTesting),
  };
}

export function testAccess(moduleId: ModuleId, p: Progress, testerOpen: TesterOpen) {
  const earned = lessonsOf(moduleId).every((l) => p.completedNodes[lessonKey(l.id)]);
  const forTesting = !earned && testerOpen(testKey(moduleId)); // TESTER
  return { earned, forTesting, unlocked: earned || forTesting, best: p.completedNodes[testKey(moduleId)] };
}
