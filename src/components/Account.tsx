import { useEffect, useState } from 'react';
import { CloudOff, LogOut, Trash2, UserRound } from 'lucide-react';
import { loadCloud, useAccount } from '../lib/account.ts';
import { Button, IconButton } from './ui.tsx';

type Cloud = Awaited<ReturnType<typeof loadCloud>>;

/** Google's "G", as its sign-in branding asks for on a "Sign in with Google" button. */
function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function Avatar({ size = 36 }: { size?: number }) {
  const user = useAccount((s) => s.user);
  const [broken, setBroken] = useState(false);
  if (user?.photo && !broken)
    return <img src={user.photo} alt="" width={size} height={size} referrerPolicy="no-referrer" onError={() => setBroken(true)} className="rounded-full" />;
  const initial = (user?.name ?? user?.email ?? '?').trim().charAt(0).toUpperCase();
  return (
    <span style={{ width: size, height: size }} className="flex items-center justify-center rounded-full bg-accent-fill text-sm font-extrabold text-white">
      {initial}
    </span>
  );
}

/** Header button: the learner's picture when signed in, otherwise a "Sign in" person icon. Opens Settings. */
export function AccountButton({ onClick }: { onClick: () => void }) {
  const { available, status, user } = useAccount();
  if (!available) return null;
  if (status === 'signed-in')
    return (
      <button type="button" onClick={onClick} aria-label={`Signed in as ${user?.email ?? user?.name}. Account settings`} title={user?.email ?? undefined} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-line bg-surface">
        <Avatar size={28} />
      </button>
    );
  return (
    <IconButton label="Sign in to keep your progress in your profile" onClick={onClick}>
      <UserRound size={20} />
    </IconButton>
  );
}

function SyncLine() {
  const { sync, error } = useAccount();
  if (sync === 'error') return <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-bold text-danger">{error}</p>;
  if (sync === 'offline')
    return (
      <p className="flex items-center gap-1.5 text-sm text-muted">
        <CloudOff size={16} /> Offline. Changes are kept here and saved to your profile when the connection is back.
      </p>
    );
  return <p className="text-sm text-muted">{sync === 'saved' ? 'Progress is saved to your profile.' : sync === 'saving' ? 'Saving to your profile…' : 'Connecting to your profile…'}</p>;
}

/** Settings section: sign in with Google, see the sync state, sign out, delete the cloud copy. */
export function AccountSection() {
  const { available, status, user, error } = useAccount();
  const [cloud, setCloud] = useState<Cloud | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [working, setWorking] = useState(false);

  // The sign-in pop-up has to open straight from the click, so the Firebase code is fetched beforehand.
  useEffect(() => {
    if (!available) return;
    loadCloud().then(setCloud, () => setLoadFailed(true));
  }, [available]);

  if (!available) return null;

  const run = async (job: () => Promise<void>) => {
    setWorking(true);
    try {
      await job();
    } catch {
      useAccount.setState({ error: 'That did not work. Check the internet connection and try again.' });
    } finally {
      setWorking(false);
    }
  };

  const deleteCopy = () => {
    if (window.confirm('Delete the copy of your progress in your profile and sign out? The progress in this browser stays.'))
      void run(() => cloud!.deleteCloudCopy());
  };

  return (
    <section className="space-y-3">
      <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted">Account</h3>
      {status === 'signed-in' && user ? (
        <>
          <div className="flex items-center gap-3">
            <Avatar />
            <div className="min-w-0 leading-tight">
              {user.name && <div className="truncate font-extrabold">{user.name}</div>}
              <div className="truncate text-sm text-muted">{user.email}</div>
            </div>
          </div>
          <SyncLine />
          <Button full tone="neutral" disabled={!cloud || working} onClick={() => void run(() => cloud!.signOut())}>
            <LogOut size={18} /> Sign out
          </Button>
          <p className="text-xs text-muted">
            Signing out keeps the progress in this browser.{' '}
            <button type="button" disabled={!cloud || working} onClick={deleteCopy} className="inline-flex items-center gap-1 font-bold text-danger underline underline-offset-2">
              <Trash2 size={12} /> Delete the copy in your profile
            </button>
          </p>
        </>
      ) : status === 'checking' ? (
        <p className="text-sm text-muted">Restoring your sign-in…</p>
      ) : (
        <>
          <p className="text-sm text-muted">
            Sign in to keep your progress in your profile and continue on any device. Without signing in it stays in
            this browser only. Only your progress and your name and email are stored (
            <a href="privacy.html" target="_blank" rel="noopener" className="font-bold text-accent underline underline-offset-2">Privacy</a>).
          </p>
          <Button full tone="neutral" disabled={!cloud || working} onClick={() => void run(() => cloud!.signIn())}>
            <GoogleG /> Sign in with Google
          </Button>
          {loadFailed && <p className="text-sm text-danger">Sign-in could not be loaded. Check the internet connection and reopen Settings.</p>}
        </>
      )}
      {error && status !== 'signed-in' && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-bold text-danger">{error}</p>}
    </section>
  );
}

/** The line under the course on the home screen: where the progress lives. */
export function StorageNote() {
  const { available, status } = useAccount();
  if (status === 'signed-in') return <p>Progress is saved in this browser and in your profile.</p>;
  return (
    <p>
      Progress is stored in this browser only.{' '}
      {available ? 'Sign in (Settings) to keep it in your profile, or export it to a file.' : 'Use Settings to export or import it.'}
    </p>
  );
}
