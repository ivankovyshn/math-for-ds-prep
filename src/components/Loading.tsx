import { CloudOff, RotateCw } from 'lucide-react';
import { Button } from './ui.tsx';

/**
 * A thin bar under the top edge while a module's content is on its way (data/content.ts). The page on screen
 * stays until the next one is ready; the bar appears only if that takes longer than a moment (see index.css).
 */
export function LoadingBar() {
  return <div className="loading-bar" role="status" aria-label="Loading" />;
}

/** A whole-screen wait, when there is no page to keep on screen: the course was opened at a lesson's address. */
export function LoadingScreen() {
  return (
    <div className="loading-screen flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center" role="status">
      <RotateCw size={28} className="animate-spin text-accent" />
      <p className="text-sm font-bold text-muted">Loading the lesson…</p>
    </div>
  );
}

/** A module did not arrive: no connection, or the course was updated while this page was open. */
export function LoadFailed({ onRetry, onHome }: { onRetry: () => void; onHome: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 px-6 text-center" role="alert">
      <CloudOff size={44} className="text-muted" />
      <h1 className="text-2xl font-extrabold">This part of the course did not load</h1>
      <p className="text-muted">Check your connection and try again. If it keeps failing, reload the page: the course may have been updated.</p>
      <div className="flex w-full flex-col gap-3 pt-2">
        <Button full onClick={onRetry}><RotateCw size={18} /> Try again</Button>
        <Button full tone="neutral" onClick={onHome}>Back to the course</Button>
      </div>
    </div>
  );
}
