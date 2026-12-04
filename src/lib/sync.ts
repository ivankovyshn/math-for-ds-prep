import type { ProgressData } from '../store/useProgress.ts';
import { mergeProgress } from './mergeProgress.ts';
import { OWNER_KEY, STASH_PREFIX, readFlagIn, writeFlagIn, type KeyValue, type SyncFlag } from './syncFlag.ts';

/**
 * Progress sync between this browser and the learner's profile copy, apart from Firebase: cloud.ts runs it with
 * Firestore and the progress store, scripts/sync-test.mjs with an in-memory document and two or more clients.
 *
 * Every sync is one transaction on the profile document: read it, decide (reconcile), write the result. A save
 * therefore merges with what another device saved meanwhile instead of overwriting it, and a transaction that
 * raced another one runs again on the newer document.
 */

/** The progress kept in the profile: everything but the theme, which stays per device. */
export type Synced = Omit<ProgressData, 'theme'>;

/** The profile document (progress/{uid}), without its server timestamp. */
export interface ProfileDoc {
  json: string;
  schema?: number;
  /** Grows by one each time a reset or import replaces the copy as a whole; missing means 0. */
  epoch?: number;
}

export interface SyncDeps {
  /** Runs `step` on the document in one transaction; it may run again if the document changed meanwhile. What it returns is written. */
  transact(uid: string, step: (doc: ProfileDoc | null) => ProfileDoc | null): Promise<void>;
  /** Reads the document; enough when this browser has nothing to save (a transaction costs a read and a commit). */
  read(uid: string): Promise<ProfileDoc | null>;
  getLocal(): ProgressData;
  /** Puts progress from the profile (or merged with it) into this browser; not counted as the learner's change. */
  setLocal(data: Synced): void;
  storage: KeyValue;
  /** Reads saved progress: known fields only, older layouts upgraded (cleanProgress). */
  parse(json: string, schema: number | undefined, theme: ProgressData['theme']): ProgressData;
  schema: number;
  /** The progress of a learner who has not started. */
  empty: Synced;
}

export function synced(s: Synced): Synced {
  return {
    streakCount: s.streakCount,
    lastActiveDate: s.lastActiveDate,
    activeDays: s.activeDays,
    longestStreak: s.longestStreak,
    completedNodes: s.completedNodes,
    lecturesRead: s.lecturesRead,
    extraUnlocked: s.extraUnlocked,
    mistakes: s.mistakes,
    mistakesCleared: s.mistakesCleared,
  };
}

/** JSON with the keys of every object sorted, so that equal progress compares equal whatever the key order. */
const canon = (v: unknown) =>
  JSON.stringify(v, (_k, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x));
export const same = (a: Synced, b: Synced) => canon(synced(a)) === canon(synced(b));

type Outcome =
  | { kind: 'deleted' }
  | {
      kind: 'synced';
      /** What to write to the profile (null: it is up to date). */
      write: ProfileDoc | null;
      /** What this browser should hold now (null: it already does). */
      local: Synced | null;
      epoch: number;
      /** The profile was replaced elsewhere: `local` is taken as it is, without this browser's changes. */
      replaced?: boolean;
    };

/** Decides one sync from this browser's progress, the profile document and the bookkeeping. */
export function reconcile(local: ProgressData, doc: ProfileDoc | null, f: SyncFlag | null, d: Pick<SyncDeps, 'parse' | 'schema'>): Outcome {
  const mine = synced(local);
  const here = f?.epoch ?? 0;
  const save = (data: Synced, epoch: number): ProfileDoc => ({ json: JSON.stringify(synced(data)), schema: d.schema, epoch });

  if (!doc) {
    // Synced before and now gone: it was deleted on another device. Writing it again would undo the deletion.
    if (f?.known) return { kind: 'deleted' };
    return { kind: 'synced', write: save(mine, here), local: null, epoch: here };
  }

  const epoch = doc.epoch ?? 0;
  if (f?.replace) return { kind: 'synced', write: save(mine, epoch + 1), local: null, epoch: epoch + 1 };

  const remote = synced(d.parse(doc.json, doc.schema, local.theme));
  if (f?.known && epoch !== here) return { kind: 'synced', write: null, local: same(remote, mine) ? null : remote, epoch, replaced: true };

  // Changes here: merge (nothing either side earned is lost). None: the profile copy is the newer one.
  const result = f?.dirty ? synced(mergeProgress(local, { ...remote, theme: local.theme })) : remote;
  return { kind: 'synced', write: same(result, remote) ? null : save(result, epoch), local: same(result, mine) ? null : result, epoch };
}

export type SyncResult = 'idle' | 'saved' | 'deleted';

export function createSync(d: SyncDeps) {
  let uid: string | null = null;
  let changes = 0; // the learner's changes here, so that a sync only clears `dirty` if none came in meanwhile
  let busy: Promise<unknown> = Promise.resolve();
  /** Syncs, sign-outs and deletions run one at a time. */
  function exclusive<T>(job: () => Promise<T>): Promise<T> {
    const run = busy.then(job, job);
    busy = run.catch(() => undefined);
    return run;
  }

  const flag = () => readFlagIn(d.storage);
  const setFlag = (f: SyncFlag | null) => writeFlagIn(d.storage, f);
  const patchFlag = (p: Partial<SyncFlag>) => {
    const f = flag();
    if (f) setFlag({ ...f, ...p });
  };

  function sync(): Promise<SyncResult> {
    return exclusive(async () => {
      const id = uid;
      if (!id) return 'idle';
      const at = changes;
      let outcome: Outcome | undefined;
      const f = flag();
      if (f?.known && !f.dirty && !f.replace) {
        // Nothing to save: fetching the profile copy is enough. Should a change come in meanwhile and the copy
        // need writing after all, the transaction below does it.
        const doc = await d.read(id);
        outcome = reconcile(d.getLocal(), doc, flag(), d);
        if (outcome.kind === 'synced' && outcome.write) outcome = undefined;
      }
      if (!outcome)
        await d.transact(id, (doc) => {
          outcome = reconcile(d.getLocal(), doc, flag(), d);
          return outcome.kind === 'synced' ? outcome.write : null;
        });
      if (uid !== id || !outcome) return 'idle';
      if (outcome.kind === 'deleted') {
        uid = null;
        setFlag(null);
        return 'deleted';
      }
      if (outcome.local) {
        // Changes made while the transaction ran are kept: they are merged into the result (and saved next time).
        const now = d.getLocal();
        const next = changes === at || outcome.replaced ? outcome.local : synced(mergeProgress(now, { ...outcome.local, theme: now.theme }));
        if (!same(next, now)) d.setLocal(next);
      }
      patchFlag({ known: true, epoch: outcome.epoch, ...(changes === at && { dirty: false, replace: false }) });
      return 'saved';
    });
  }

  return {
    sync,
    exclusive,
    get uid() {
      return uid;
    },

    /**
     * A learner signs in, or an earlier sign-in is restored. A new sign-in here merges this browser's progress
     * into the profile, unless that progress belongs to another profile: then it is put aside (it comes back when
     * that profile signs in here again) and this browser starts from the new profile's own progress.
     */
    signIn(id: string): Promise<SyncResult> {
      const f = flag();
      if (!f || f.uid !== id) {
        const owner = d.storage.getItem(OWNER_KEY) ?? f?.uid ?? null;
        if (owner && owner !== id) {
          const theirs = synced(d.getLocal());
          if (!same(theirs, d.empty)) d.storage.setItem(STASH_PREFIX + owner, JSON.stringify({ json: JSON.stringify(theirs), schema: d.schema }));
          d.setLocal(d.empty);
        }
        const stash = d.storage.getItem(STASH_PREFIX + id);
        if (stash) {
          const { json, schema } = JSON.parse(stash) as ProfileDoc;
          const local = d.getLocal();
          d.setLocal(synced(mergeProgress(local, d.parse(json, schema, local.theme))));
          d.storage.removeItem(STASH_PREFIX + id);
        }
        setFlag({ uid: id, dirty: true });
      }
      // Also on a restored sign-in: browsers signed in before this bookkeeping existed have no owner yet.
      d.storage.setItem(OWNER_KEY, id);
      uid = id;
      return sync();
    },

    /** Signed out (here or elsewhere): stop syncing. The progress, and whose it is, stay in this browser. */
    signedOut() {
      uid = null;
      setFlag(null);
    },

    /** The learner changed the progress here. */
    changed() {
      if (!uid) return;
      changes++;
      patchFlag({ dirty: true });
    },

    /** Stops syncing at once, before the copy is deleted, so that nothing saves it again. */
    stop() {
      uid = null;
    },
  };
}

export type Sync = ReturnType<typeof createSync>;
