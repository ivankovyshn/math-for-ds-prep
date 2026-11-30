import { create } from 'zustand';
import { FIREBASE_CONFIG } from '../firebase.config.ts';

/**
 * Sign-in with Google keeps progress in the learner's profile (Firestore) as well as in this browser. Everything
 * here works without Firebase: the Firebase code (src/lib/cloud.ts) is a separate chunk, fetched only when the
 * learner signs in or was signed in before, so a learner who never signs in never downloads it.
 */
export type SyncState = 'idle' | 'saving' | 'saved' | 'offline' | 'error';

export interface AccountUser {
  uid: string;
  email: string | null;
  name: string | null;
  photo: string | null;
}

interface AccountState {
  /** Sign-in is offered only when a Firebase project is configured. */
  available: boolean;
  /** 'checking' while an earlier sign-in is restored on page load. */
  status: 'signed-out' | 'checking' | 'signed-in';
  user: AccountUser | null;
  sync: SyncState;
  lastSyncedAt: number | null;
  /** A message for the learner when sign-in or saving failed. */
  error: string | null;
}

export const useAccount = create<AccountState>(() => ({
  available: !!FIREBASE_CONFIG,
  status: 'signed-out',
  user: null,
  sync: 'idle',
  lastSyncedAt: null,
  error: null,
}));

/** This browser's sync bookkeeping: whose profile it syncs with, and whether it has changes not saved there yet. */
const FLAG_KEY = 'mathds-account';
export interface SyncFlag {
  uid: string;
  dirty: boolean;
}
export function readFlag(): SyncFlag | null {
  try {
    const f = JSON.parse(localStorage.getItem(FLAG_KEY) ?? 'null') as SyncFlag | null;
    return f && typeof f.uid === 'string' ? f : null;
  } catch {
    return null;
  }
}
export const writeFlag = (f: SyncFlag | null) => (f ? localStorage.setItem(FLAG_KEY, JSON.stringify(f)) : localStorage.removeItem(FLAG_KEY));

type Cloud = typeof import('./cloud.ts');
let cloud: Promise<Cloud> | null = null;
/** Fetches and starts the Firebase code (once). */
export function loadCloud(): Promise<Cloud> {
  cloud ??= import('./cloud.ts').then((c) => {
    c.init();
    return c;
  });
  cloud.catch(() => (cloud = null));
  return cloud;
}

/** On page load: restore the sign-in of a learner who signed in before. */
export function startAccount() {
  if (!FIREBASE_CONFIG || !readFlag()) return;
  useAccount.setState({ status: 'checking' });
  loadCloud().catch(() => useAccount.setState({ status: 'signed-out', error: 'Sign-in could not be loaded. Check the internet connection.' }));
}
