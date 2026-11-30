import type { ProgressData } from '../store/useProgress.ts';
import { longestRun, runEndingAt } from './streak.ts';

const earlier = (a: string, b: string) => (a <= b ? a : b);

function unionEarliest(a: Record<string, string>, b: Record<string, string>): Record<string, string> {
  const out = { ...a };
  for (const [k, t] of Object.entries(b)) out[k] = out[k] ? earlier(out[k], t) : t;
  return out;
}

/**
 * Joins the progress of two devices so that nothing either of them earned is lost: a lesson passed on either
 * is passed (best score, first date), a lecture read on either is read, a mistake open on either stays open
 * (the most recent record of it wins), and a day practised on either counts for the streak. The theme is
 * the first argument's (the device in hand).
 */
export function mergeProgress(local: ProgressData, remote: ProgressData): ProgressData {
  const completedNodes = { ...local.completedNodes };
  for (const [k, r] of Object.entries(remote.completedNodes)) {
    const l = completedNodes[k];
    if (!l) completedNodes[k] = r;
    else {
      const best = r.bestCorrect > l.bestCorrect ? r : l;
      completedNodes[k] = { bestCorrect: best.bestCorrect, total: best.total, completedAt: earlier(l.completedAt, r.completedAt) };
    }
  }

  const mistakes = { ...local.mistakes };
  for (const [id, r] of Object.entries(remote.mistakes)) {
    const l = mistakes[id];
    if (!l || r.lastMissedAt > l.lastMissedAt || (r.lastMissedAt === l.lastMissedAt && r.misses > l.misses)) mistakes[id] = r;
  }

  const activeDays = [...new Set([...local.activeDays, ...remote.activeDays])].sort();
  const lastActiveDate = activeDays.at(-1) ?? null;
  const streakCount = lastActiveDate ? runEndingAt(new Set(activeDays), lastActiveDate) : 0;
  const streak = {
    lastActiveDate,
    streakCount,
    activeDays,
    longestStreak: Math.max(local.longestStreak, remote.longestStreak, longestRun(activeDays)),
  };

  return {
    ...streak,
    completedNodes,
    lecturesRead: unionEarliest(local.lecturesRead, remote.lecturesRead),
    extraUnlocked: unionEarliest(local.extraUnlocked, remote.extraUnlocked),
    mistakes,
    theme: local.theme,
  };
}
