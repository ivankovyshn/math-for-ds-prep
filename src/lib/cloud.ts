/**
 * Firebase sign-in and progress sync. Loaded on demand by account.ts (see there).
 *
 * The learner's progress is one Firestore document, progress/{uid}: { json, schema, epoch, updatedAt }. This
 * browser keeps working offline from localStorage as before; the profile copy follows it (the rules are in
 * sync.ts, which this file runs with Firestore):
 *   • any change here is saved there a moment later (and again when the connection comes back), merged in one
 *     transaction with whatever another device saved meanwhile;
 *   • when the page is opened or comes back into view, the profile copy is fetched and taken (merged, if this
 *     browser has unsaved changes);
 *   • a reset or import replaces the copy as a whole; a copy deleted on another device signs this one out.
 * The theme stays per device. Tester unlocks are not synced.
 */
import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut as authSignOut, type User } from 'firebase/auth';
import { deleteDoc, doc, getFirestore, runTransaction, serverTimestamp } from 'firebase/firestore/lite';
import { FIREBASE_CONFIG } from '../firebase.config.ts';
import { PROGRESS_SCHEMA, cleanProgress, emptyProgress, useProgress, type ProgressData } from '../store/useProgress.ts';
import { readFlag, useAccount } from './account.ts';
import { createSync, same, synced, type ProfileDoc, type SyncResult } from './sync.ts';

const app = initializeApp(FIREBASE_CONFIG!);
const auth = getAuth(app);
const db = getFirestore(app);
const progressDoc = (uid: string) => doc(db, 'progress', uid);

/** Wait this long after the last change before saving, so that a session's answers go out together. */
const SAVE_DELAY_MS = 1500;

let applyingRemote = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

const engine = createSync({
  transact: (uid, step) =>
    runTransaction(db, async (tx) => {
      const ref = progressDoc(uid);
      const snap = await tx.get(ref);
      const out = step(snap.exists() ? (snap.data() as ProfileDoc) : null);
      if (out) tx.set(ref, { ...out, updatedAt: serverTimestamp() });
    }),
  getLocal: () => useProgress.getState(),
  setLocal: (data) => {
    applyingRemote = true;
    useProgress.setState(synced(data));
    applyingRemote = false;
  },
  storage: localStorage,
  parse: (json, schema, theme) => cleanProgress({ ...(JSON.parse(json) as ProgressData), schema, theme }),
  schema: PROGRESS_SCHEMA,
  empty: emptyProgress(),
});

function failed(e: unknown) {
  const offline = !navigator.onLine;
  useAccount.setState({ sync: offline ? 'offline' : 'error', error: offline ? null : `Saving to your profile failed (${(e as { code?: string }).code ?? 'unknown error'}). It will be tried again.` });
}

/** Runs one sync (or the first one after signing in) and shows how it went. */
async function report(job: () => Promise<SyncResult>) {
  clearTimeout(saveTimer);
  try {
    if (readFlag()?.dirty) useAccount.setState({ sync: 'saving' });
    const result = await job();
    if (result === 'saved') useAccount.setState({ sync: 'saved', lastSyncedAt: Date.now(), error: null });
    if (result === 'deleted') {
      await authSignOut(auth);
      useAccount.setState({
        error: 'The copy of your progress in your profile was deleted on another device, so this browser stopped syncing and signed out. The progress here stays; sign in again to start a new copy.',
      });
    }
  } catch (e) {
    failed(e);
  }
}

const userOf = (u: User) => ({ uid: u.uid, email: u.email, name: u.displayName, photo: u.photoURL });

let started = false;
export function init() {
  if (started) return;
  started = true;

  onAuthStateChanged(auth, (user) => {
    if (!user) {
      clearTimeout(saveTimer);
      engine.signedOut();
      useAccount.setState({ status: 'signed-out', user: null, sync: 'idle', lastSyncedAt: null });
      return;
    }
    useAccount.setState({ status: 'signed-in', user: userOf(user), error: null });
    void report(() => engine.signIn(user.uid));
  });

  useProgress.subscribe((s, prev) => {
    if (!engine.uid || applyingRemote || same(s, prev)) return;
    engine.changed();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void report(engine.sync), SAVE_DELAY_MS);
  });

  const refresh = () => {
    if (!engine.uid) return;
    if (readFlag()?.dirty && document.visibilityState === 'hidden') void report(engine.sync); // leaving: save what is pending
    else if (document.visibilityState === 'visible') void report(engine.sync);
  };
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('online', () => engine.uid && void report(engine.sync));
}

/** Must be called straight from a click: browsers block pop-ups that are not. */
export async function signIn() {
  useAccount.setState({ error: null });
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
    useAccount.setState({
      error:
        code === 'auth/popup-blocked'
          ? 'The browser blocked the sign-in window. Allow pop-ups for this site and try again.'
          : code === 'auth/network-request-failed'
            ? 'No connection to Google. Check the internet connection and try again.'
            : `Sign-in failed (${code || 'unknown error'}).`,
    });
  }
}

/** Saves what is pending, then signs out. The progress stays in this browser. */
export async function signOut() {
  if (readFlag()?.dirty) await report(engine.sync);
  await authSignOut(auth);
}

/** Deletes the profile copy of the progress and signs out. The progress stays in this browser. */
export async function deleteCloudCopy() {
  const id = engine.uid;
  if (!id) return;
  clearTimeout(saveTimer);
  engine.stop(); // so that nothing saves it again
  try {
    await engine.exclusive(() => deleteDoc(progressDoc(id)));
  } catch (e) {
    void report(() => engine.signIn(id)); // not deleted: keep syncing
    throw e;
  }
  await authSignOut(auth);
}
