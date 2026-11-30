/**
 * Firebase sign-in and progress sync. Loaded on demand by account.ts (see there).
 *
 * The learner's progress is one Firestore document, progress/{uid}: { json, schema, updatedAt }. This browser
 * keeps working offline from localStorage as before; the cloud copy follows it:
 *   • any change here is saved there a moment later (and again when the connection comes back);
 *   • when the page is opened or comes back into view, the cloud copy is fetched. If this browser has nothing
 *     unsaved, it simply takes the cloud copy; if it has (first sign-in here, or changes made offline), the two
 *     are merged (mergeProgress: nothing earned on either is lost) and the result is saved.
 * The theme stays per device. Tester unlocks are not synced.
 */
import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut as authSignOut, type User } from 'firebase/auth';
import { deleteDoc, doc, getDoc, getFirestore, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { FIREBASE_CONFIG } from '../firebase.config.ts';
import { PROGRESS_SCHEMA, cleanProgress, useProgress, type ProgressData } from '../store/useProgress.ts';
import { mergeProgress } from './mergeProgress.ts';
import { readFlag, useAccount, writeFlag } from './account.ts';

const app = initializeApp(FIREBASE_CONFIG!);
const auth = getAuth(app);
const db = getFirestore(app);
const progressDoc = (uid: string) => doc(db, 'progress', uid);

/** Wait this long after the last change before saving, so that a session's answers go out together. */
const SAVE_DELAY_MS = 1500;

let uid: string | null = null;
let applyingRemote = false;
let changes = 0; // counts local changes, so that a save only clears `dirty` if nothing changed meanwhile
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let busy: Promise<void> = Promise.resolve(); // pulls and saves run one at a time
const queue = (job: () => Promise<void>) => (busy = busy.then(job, job));

const setDirty = (dirty: boolean) => uid && writeFlag({ uid, dirty });
const synced = (s: ProgressData): Omit<ProgressData, 'theme'> => ({
  streakCount: s.streakCount,
  lastActiveDate: s.lastActiveDate,
  activeDays: s.activeDays,
  longestStreak: s.longestStreak,
  completedNodes: s.completedNodes,
  lecturesRead: s.lecturesRead,
  extraUnlocked: s.extraUnlocked,
  mistakes: s.mistakes,
});
const same = (a: ProgressData, b: ProgressData) => JSON.stringify(synced(a)) === JSON.stringify(synced(b));

function failed(e: unknown) {
  const offline = !navigator.onLine;
  useAccount.setState({ sync: offline ? 'offline' : 'error', error: offline ? null : `Saving to your profile failed (${(e as { code?: string }).code ?? 'unknown error'}). It will be tried again.` });
}

/** Writes this browser's progress to the profile. Runs inside a queued job. */
async function write(id: string) {
  const at = changes;
  useAccount.setState({ sync: 'saving' });
  await setDoc(progressDoc(id), { json: JSON.stringify(synced(useProgress.getState())), schema: PROGRESS_SCHEMA, updatedAt: serverTimestamp() });
  if (uid === id && at === changes) setDirty(false);
  useAccount.setState({ sync: 'saved', lastSyncedAt: Date.now(), error: null });
}

function save(): Promise<void> {
  clearTimeout(saveTimer);
  return queue(async () => {
    if (!uid) return;
    try {
      await write(uid);
    } catch (e) {
      failed(e);
    }
  });
}

function pull(): Promise<void> {
  return queue(async () => {
    const id = uid;
    if (!id) return;
    try {
      const snap = await getDoc(progressDoc(id));
      if (uid !== id) return;
      if (!snap.exists()) return void (await write(id));
      const { json, schema } = snap.data() as { json: string; schema?: number };
      const local = useProgress.getState();
      const remote = cleanProgress({ ...JSON.parse(json), schema, theme: local.theme });
      const result = readFlag()?.dirty ? mergeProgress(local, remote) : remote;
      if (!same(result, local)) {
        applyingRemote = true;
        useProgress.setState(synced(result));
        applyingRemote = false;
      }
      if (!same(result, remote)) return void (await write(id));
      setDirty(false);
      useAccount.setState({ sync: 'saved', lastSyncedAt: Date.now(), error: null });
    } catch (e) {
      failed(e);
    }
  });
}

const userOf = (u: User) => ({ uid: u.uid, email: u.email, name: u.displayName, photo: u.photoURL });

let started = false;
export function init() {
  if (started) return;
  started = true;

  onAuthStateChanged(auth, (user) => {
    if (!user) {
      uid = null;
      writeFlag(null);
      useAccount.setState({ status: 'signed-out', user: null, sync: 'idle', lastSyncedAt: null });
      return;
    }
    const flag = readFlag();
    uid = user.uid;
    // First sign-in in this browser (or another profile than before): merge what is here into the profile.
    if (!flag || flag.uid !== user.uid) writeFlag({ uid: user.uid, dirty: true });
    useAccount.setState({ status: 'signed-in', user: userOf(user), error: null });
    void pull();
  });

  useProgress.subscribe((s, prev) => {
    if (!uid || applyingRemote || same(s, prev)) return;
    changes++;
    setDirty(true);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void save(), SAVE_DELAY_MS);
  });

  const refresh = () => {
    if (!uid) return;
    if (readFlag()?.dirty && document.visibilityState === 'hidden') void save(); // leaving: save what is pending
    else if (document.visibilityState === 'visible') void pull();
  };
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('online', () => uid && void pull());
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
  if (readFlag()?.dirty) await save();
  await authSignOut(auth);
}

/** Deletes the cloud copy of the progress and signs out. The progress stays in this browser. */
export async function deleteCloudCopy() {
  const id = uid;
  if (!id) return;
  clearTimeout(saveTimer);
  await queue(async () => {
    await deleteDoc(progressDoc(id));
  });
  uid = null; // so that the sign-out does not save it again
  await authSignOut(auth);
}
