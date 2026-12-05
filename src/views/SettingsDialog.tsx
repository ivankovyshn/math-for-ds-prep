import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Coffee, Download, Lock, Power, Trash2, Upload, X } from 'lucide-react';
import { exportProgress, useProgress } from '../store/useProgress.ts';
import { MAX_FILE_BYTES, readProgressFile } from '../lib/progressCheck.ts';
import { clearPlace } from '../lib/place.ts';
import { Button, ButtonLink, IconButton } from '../components/ui.tsx';
import { SUPPORT_URL } from '../components/Support.tsx';
import { AccountSection } from '../components/Account.tsx';
import { markReplaced, useAccount } from '../lib/account.ts';
import { TESTER_HASH, useTesterMode, useTesterUnlocks } from '../tester.ts'; // TESTER
import { useDialogFocus } from '../lib/useDialogFocus.ts';

/** Account and data: sign in, move progress between devices, reset. */
export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useDialogFocus(box, open, onClose);
  const [message, setMessage] = useState<string | null>(null);
  const testerMode = useTesterMode(); // TESTER
  const testerUnlocked = useTesterUnlocks((s) => Object.keys(s.keys).length); // TESTER
  const signedIn = useAccount((s) => s.status === 'signed-in');
  const account = useAccount((s) => s.user?.email ?? s.user?.name ?? null);

  const download = () => {
    const blob = new Blob([JSON.stringify(exportProgress(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mathds-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage('Progress file downloaded.');
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const checked = readProgressFile(file.size > MAX_FILE_BYTES ? '' : await file.text(), file.size);
      if (!checked.ok) return setMessage(checked.reason);
      const where = signedIn ? `here and in the profile${account ? ` of ${account}` : ''} (so on every device signed in to it)` : 'in this browser';
      if (!window.confirm(`Replace the progress ${where} with this file?\n\nThe file has ${checked.summary}.`)) return;
      markReplaced();
      useProgress.getState().importData(checked.data);
      clearPlace();
      setMessage('Progress imported.');
    } catch {
      setMessage('The file could not be read. The progress here was not changed.');
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const reset = () => {
    const where = signedIn ? ' here and in your profile, so on every device you sign in on' : '';
    if (window.confirm(`Delete all progress (streak, completed lessons, mistakes)${where}? This cannot be undone.`)) {
      markReplaced();
      useProgress.getState().reset();
      clearPlace();
      useTesterUnlocks.getState().relockAll(); // TESTER
      setMessage('Progress reset.');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-30 flex items-end justify-center bg-black/60 sm:items-center sm:p-5" onClick={onClose}>
          <motion.div
            ref={box}
            initial={{ y: 40 }}
            animate={{ y: 0 }}
            exit={{ y: 40 }}
            role="dialog"
            aria-modal="true"
            aria-label="Settings and data"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88dvh] w-full max-w-md space-y-5 overflow-y-auto rounded-t-3xl border-2 border-line bg-surface p-5 sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold">Settings & data</h2>
              <IconButton label="Close" onClick={onClose}><X size={20} /></IconButton>
            </div>

            <AccountSection />

            <section className="space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted">{signedIn ? 'Progress file' : 'Move progress to another device'}</h3>
              <p className="text-sm text-muted">
                {signedIn
                  ? 'Your progress follows your profile. You can still export it to a file as a backup, or import a file.'
                  : 'Progress lives in this browser. Export it to a file and import that file on your phone or another computer.'}
              </p>
              <div className="flex gap-3">
                <Button full tone="accent" onClick={download}><Download size={18} /> Export</Button>
                <Button full tone="neutral" onClick={() => fileInput.current?.click()}><Upload size={18} /> Import</Button>
                <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
              </div>
              {message && <p className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-bold" role="status">{message}</p>}
            </section>

            {testerMode && ( // TESTER
              <section className="space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted">Testing</h3>
                <p className="text-sm text-muted">
                  Testing mode is on in this browser: the Unlock button next to a locked lesson opens it without passing the
                  lessons before it. Learners do not see it; it turns on when the course is opened with {TESTER_HASH} at the end
                  of the address.
                  {testerUnlocked
                    ? ` Unlocked with it: ${testerUnlocked}. Lock them again to see the normal order; lessons you passed or started stay open.`
                    : ''}
                </p>
                <div className="flex gap-3">
                  <Button full tone="neutral" disabled={!testerUnlocked} onClick={() => { useTesterUnlocks.getState().relockAll(); setMessage('Testing unlocks removed.'); }}>
                    <Lock size={18} /> Lock again
                  </Button>
                  <Button full tone="neutral" onClick={() => { useTesterUnlocks.getState().turnOff(); setMessage(`Testing mode is off. Open the course with ${TESTER_HASH} at the end of the address to turn it on again.`); }}>
                    <Power size={18} /> Turn off
                  </Button>
                </div>
              </section>
            )}

            <section className="space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted">Support the project</h3>
              <p className="text-sm text-muted">
                The course is free, with no ads and no sign-up needed. If it helped you, you can thank the author with a donation
                to a Monobank jar.
              </p>
              <ButtonLink full tone="neutral" href={SUPPORT_URL}><Coffee size={18} /> Support the project</ButtonLink>
            </section>

            <section className="space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted">Danger zone</h3>
              <Button full tone="danger" onClick={reset}><Trash2 size={18} /> Reset all progress</Button>
            </section>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
