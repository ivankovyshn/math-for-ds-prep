import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, Loader2, Pencil, Play, RotateCcw } from 'lucide-react';
import { OutputBox, Pseudocode } from './Pseudocode.tsx';
import { RUN_TIMEOUT_S, runPython, withNumpyImport, type RunResult, type RunStatus } from '../lib/python.ts';

type State =
  | { phase: 'idle' }
  | { phase: 'busy'; status: RunStatus | 'queued' }
  | { phase: 'done'; result: RunResult; ranOriginal: boolean };

const STATUS_TEXT: Record<RunStatus | 'queued', string> = {
  queued: 'Waiting for the previous run…',
  'loading-python': 'Loading Python (about 10 MB, only the first time)…',
  'loading-numpy': 'Loading NumPy (only the first time)…',
  running: 'Running…',
};

/**
 * Lecture Python code that the learner can run in the browser, and edit: change a number, run again, see
 * what changes. The stated output stays visible while the code is unchanged.
 */
export function RunnableCode({ code, output }: { code: string; output?: string }) {
  const [src, setSrc] = useState(code);
  const [editing, setEditing] = useState(false);
  const [state, setState] = useState<State>({ phase: 'idle' });
  const edited = src !== code;
  const busy = state.phase === 'busy';

  const run = async () => {
    if (busy) return;
    const ranOriginal = !edited;
    setState({ phase: 'busy', status: 'queued' });
    const result = await runPython(withNumpyImport(src), (status) => setState({ phase: 'busy', status }));
    setState({ phase: 'done', result, ranOriginal });
  };

  const reset = () => {
    setSrc(code);
    setEditing(false);
    setState({ phase: 'idle' });
  };

  const onEditorKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    e.stopPropagation(); // typing must not page through the lecture or answer a question
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      run();
    } else if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const t = e.currentTarget;
      const { selectionStart: a, selectionEnd: b } = t;
      setSrc(src.slice(0, a) + '    ' + src.slice(b));
      requestAnimationFrame(() => t.setSelectionRange(a + 4, a + 4));
    }
  };

  return (
    <div className="space-y-1.5">
      {editing ? (
        <textarea
          value={src}
          onChange={(e) => setSrc(e.target.value)}
          onKeyDown={onEditorKey}
          rows={src.split('\n').length + 1}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          wrap="off"
          aria-label="Python code, editable"
          className="block w-full resize-y overflow-x-auto rounded-2xl border-2 border-accent bg-bg px-3 py-3 font-mono text-base leading-6 outline-none sm:text-[15px] sm:leading-7"
        />
      ) : (
        <Pseudocode code={src} />
      )}
      {output !== undefined && !edited && <OutputBox>{output}</OutputBox>}

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <SmallButton onClick={run} disabled={busy} primary label="Run this code in the browser">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} fill="currentColor" />} Run
        </SmallButton>
        {!editing ? (
          <SmallButton onClick={() => setEditing(true)} label="Edit the code">
            <Pencil size={15} /> Edit
          </SmallButton>
        ) : (
          <SmallButton onClick={reset} disabled={busy} label="Restore the original code">
            <RotateCcw size={15} /> Reset
          </SmallButton>
        )}
        <span className="text-xs text-muted">{editing ? 'Change it and run again · Ctrl/⌘ + Enter runs' : 'Python runs right here in the browser'}</span>
      </div>

      <div aria-live="polite">
        {state.phase === 'busy' && <p className="px-1 text-sm font-bold text-muted">{STATUS_TEXT[state.status]}</p>}
        {state.phase === 'done' && <RunOutput {...state} stated={output} editing={editing} />}
      </div>
    </div>
  );
}

function RunOutput({ result, ranOriginal, stated, editing }: { result: RunResult; ranOriginal: boolean; stated?: string; editing: boolean }) {
  if (result.timedOut)
    return (
      <OutputBox label="Stopped" tone="danger">
        {`The program ran for more than ${RUN_TIMEOUT_S} seconds and was stopped. An endless loop?`}
      </OutputBox>
    );
  const matches = ranOriginal && !result.error && stated !== undefined && result.out.trim() === stated.trim();
  return (
    <div className="space-y-1.5">
      {(result.out || !result.error) && (
        <OutputBox label={ranOriginal ? 'Run' : 'Your run'}>{result.out.replace(/\n$/, '') || '(nothing printed)'}</OutputBox>
      )}
      {result.error && (
        <OutputBox label="Error" tone="danger">
          {result.error}
        </OutputBox>
      )}
      {matches && (
        <p className="flex items-start gap-1.5 px-1 text-sm font-bold text-primary">
          <Check size={16} strokeWidth={3} className="mt-0.5 shrink-0" />
          {editing ? 'Same as the output above. Now change something and run it again.' : 'Same as the output above. Now press Edit, change something and run it again.'}
        </p>
      )}
    </div>
  );
}

function SmallButton(p: { onClick: () => void; disabled?: boolean; primary?: boolean; label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={p.onClick}
      disabled={p.disabled}
      aria-label={p.label}
      title={p.label}
      className={`flex h-9 items-center gap-1.5 rounded-xl border-2 border-b-4 px-3 text-sm font-extrabold transition-transform enabled:active:translate-y-[2px] enabled:active:border-b-2 disabled:opacity-60 ${
        p.primary ? 'border-accent-fill-deep bg-accent-fill text-white' : 'border-line bg-surface text-fg'
      }`}
    >
      {p.children}
    </button>
  );
}
