/**
 * Where the learner left off in this browser: the lesson last worked on and, for its lecture, the section and the
 * quick checks answered. The dashboard's Continue card leads back there, and so does opening that lecture again
 * before it is read. Kept per device (localStorage), apart from the progress: it is not exported or synced.
 */
export interface Place {
  lessonId: string;
  /** The lecture section, counted from 0. */
  section: number;
  /** Quick checks answered in that lecture: quiz id -> picked option id. */
  picks: Record<string, string>;
}

const KEY = 'mathds-place';

export function readPlace(): Place | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Place> | null;
    if (!p || typeof p.lessonId !== 'string') return null;
    const section = Number.isInteger(p.section) && (p.section as number) >= 0 ? (p.section as number) : 0;
    const picks = p.picks && typeof p.picks === 'object' && !Array.isArray(p.picks) ? (p.picks as Record<string, string>) : {};
    return { lessonId: p.lessonId, section, picks };
  } catch {
    return null;
  }
}

export function savePlace(place: Place) {
  try {
    localStorage.setItem(KEY, JSON.stringify(place));
  } catch {
    // Storage full or blocked: Continue then offers the next lesson instead.
  }
}

/** The learner started this lesson's practice: it becomes the place, keeping its lecture position if it was already. */
export function notePlace(lessonId: string) {
  if (readPlace()?.lessonId !== lessonId) savePlace({ lessonId, section: 0, picks: {} });
}

/** After a reset or an import the old place may no longer fit the progress. */
export function clearPlace() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
