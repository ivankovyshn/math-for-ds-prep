/**
 * This browser's sync bookkeeping, kept in localStorage next to the progress. It has no dependencies, so that the
 * main bundle can read it without fetching the Firebase code (see account.ts).
 *
 *   mathds-account       while signed in: whose profile this browser syncs with, and the state of that sync;
 *   mathds-owner         whose progress this browser holds (kept after signing out; none for a guest's);
 *   mathds-stash-<uid>   a profile's progress put aside when another account signed in here.
 */
export interface SyncFlag {
  uid: string;
  /** This browser has changes the profile has not got yet. */
  dirty: boolean;
  /** This browser has synced with the profile copy at least once: if the copy is gone, it was deleted. */
  known?: boolean;
  /** The profile copy's epoch at the last sync; it grows when a reset or import replaces the copy as a whole. */
  epoch?: number;
  /** A reset or import here: the next save replaces the profile copy instead of merging with it. */
  replace?: boolean;
}

export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const FLAG_KEY = 'mathds-account';
export const OWNER_KEY = 'mathds-owner';
export const STASH_PREFIX = 'mathds-stash-';

export function readFlagIn(storage: KeyValue): SyncFlag | null {
  try {
    const f = JSON.parse(storage.getItem(FLAG_KEY) ?? 'null') as SyncFlag | null;
    return f && typeof f.uid === 'string' ? f : null;
  } catch {
    return null;
  }
}

export const writeFlagIn = (storage: KeyValue, f: SyncFlag | null) => (f ? storage.setItem(FLAG_KEY, JSON.stringify(f)) : storage.removeItem(FLAG_KEY));

/**
 * Call right before a reset or an import replaces the progress. Signed in, the profile copy is then replaced as a
 * whole (and other devices take it as a whole). Signed out, the progress here stops belonging to the profile that
 * signed out: like a guest's, it is merged into the next profile that signs in.
 */
export function markReplacedIn(storage: KeyValue) {
  const f = readFlagIn(storage);
  if (f) writeFlagIn(storage, { ...f, dirty: true, replace: true });
  else storage.removeItem(OWNER_KEY);
}
