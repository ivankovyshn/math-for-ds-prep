import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * TEMPORARY, for testing: an Unlock button on every locked lesson and module test, so a tester can open
 * lesson 7 without passing lessons 1–6. An unlocked lesson also opens its practice and extra practice.
 *
 * Kept apart from the learner's progress: it is not exported, needs no migration, and passing a lesson still
 * records real progress as usual. To remove the feature, delete this file and the lines marked `TESTER`.
 */
export const TESTER_UNLOCK = true;

interface TesterUnlocks {
  /** lessonKey / testKey → unlocked for testing. */
  keys: Record<string, true>;
  unlock: (key: string) => void;
  relockAll: () => void;
}

export const useTesterUnlocks = create<TesterUnlocks>()(
  persist(
    (set) => ({
      keys: {},
      unlock: (key) => set((s) => ({ keys: { ...s.keys, [key]: true } })),
      relockAll: () => set({ keys: {} }),
    }),
    { name: 'mathds-tester-unlocks' },
  ),
);

/** Whether a node the normal rules keep locked was opened for testing. */
export const useTesterOpen = () => {
  const keys = useTesterUnlocks((s) => s.keys);
  return (key: string) => TESTER_UNLOCK && !!keys[key];
};

/** The same, read once (outside a component): for an address that leads straight to a locked lesson. */
export const testerOpenNow = (key: string) => TESTER_UNLOCK && !!useTesterUnlocks.getState().keys[key];
