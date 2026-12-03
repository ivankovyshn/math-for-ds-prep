import type { ProgressData } from '../store/useProgress.ts';
import { longestRun, runEndingAt } from './streak.ts';

const earlier = (a: string, b: string) => (a <= b ? a : b);
const later = (a: string, b: string) => (a >= b ? a : b);

function unionEarliest(a: Record<string, string>, b: Record<string, string>): Record<string, string> {
  const out = { ...a };
  for (const [k, t] of Object.entries(b)) out[k] = out[k] ? earlier(out[k], t) : t;
  return out;
}

/**
 * Joins the progress of two devices so that nothing either of them earned is lost: a lesson passed on either
 * is passed (best score, first date), a lecture read on either is read, and a day practised on either counts
 * for the streak. A mistake is open when its most recent miss on either is later than its most recent clearing
 * on either: a mistake cleared on one device stays cleared, a new miss opens it again. The theme is the first
 * argument's (the device in hand).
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

  const mistakesCleared = { ...local.mistakesCleared };
  for (const [id, t] of Object.entries(remote.mistakesCleared)) mistakesCleared[id] = mistakesCleared[id] ? later(mistakesCleared[id], t) : t;

  const mistakes: ProgressData['mistakes'] = {};
  for (const id of new Set([...Object.keys(local.mistakes), ...Object.keys(remote.mistakes)])) {
    const l = local.mistakes[id];
    const r = remote.mistakes[id];
    const m = !l ? r : !r ? l : r.lastMissedAt > l.lastMissedAt || (r.lastMissedAt === l.lastMissedAt && r.misses > l.misses) ? r : l;
    const cleared = mistakesCleared[id];
    if (!cleared || m.lastMissedAt > cleared) mistakes[id] = m;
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
    mistakesCleared,
    theme: local.theme,
  };
}
