import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * For testing: an Unlock button on every locked lesson and module test, so a tester can open lesson 7 without
 * passing lessons 1–6. An unlocked lesson also opens its practice and extra practice.
 *
 * Learners do not see it. Testing mode is turned on per browser by opening the course with #tester at the end of
 * the address (…/math-for-ds-prep/#tester), and turned off in Settings → Testing, which also locks again what was
 * opened with it.
 *
 * Kept apart from the learner's progress: it is not exported or synced, needs no migration, and passing a lesson
 * still records real progress as usual. To remove the feature, delete this file and the lines marked `TESTER`.
 */
export const TESTER_UNLOCK = true;

/** The address ending that turns testing mode on in this browser. */
export const TESTER_HASH = '#tester';

interface TesterUnlocks {
  /** Testing mode is on in this browser. Off by default, also for unlocks kept from before it had to be turned on. */
  on: boolean;
  /** lessonKey / testKey → unlocked for testing. They count only while testing mode is on. */
  keys: Record<string, true>;
  turnOn: () => void;
  /** Turns testing mode off and locks again everything opened with it. */
  turnOff: () => void;
  unlock: (key: string) => void;
  relockAll: () => void;
}

export const useTesterUnlocks = create<TesterUnlocks>()(
  persist(
    (set) => ({
      on: false,
      keys: {},
      turnOn: () => set({ on: true }),
      turnOff: () => set({ on: false, keys: {} }),
      unlock: (key) => set((s) => ({ keys: { ...s.keys, [key]: true } })),
      relockAll: () => set({ keys: {} }),
    }),
    { name: 'mathds-tester-unlocks' },
  ),
);

/** Turns testing mode on if the address ends in #tester. The address itself then leads home, like any unknown one. */
export function takeTesterAddress(hash: string) {
  if (TESTER_UNLOCK && hash === TESTER_HASH) useTesterUnlocks.getState().turnOn();
}

/** Whether testing mode is on in this browser: the Unlock buttons and Settings → Testing show only then. */
export const useTesterMode = () => useTesterUnlocks((s) => TESTER_UNLOCK && s.on);

/** Whether a node the normal rules keep locked was opened for testing. */
export const useTesterOpen = () => {
  const on = useTesterMode();
  const keys = useTesterUnlocks((s) => s.keys);
  return (key: string) => on && !!keys[key];
};

/** The same, read once (outside a component): for an address that leads straight to a locked lesson. */
export const testerOpenNow = (key: string) => {
  const s = useTesterUnlocks.getState();
  return TESTER_UNLOCK && s.on && !!s.keys[key];
};
