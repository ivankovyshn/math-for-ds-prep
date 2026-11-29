import type { WorkerMessage, WorkerStatus } from './python.worker.ts';

export type RunStatus = WorkerStatus;
export interface RunResult {
  out: string;
  error?: string;
  timedOut?: boolean;
}

/** A program that runs longer than this is stopped (most likely an endless loop). */
export const RUN_TIMEOUT_S = 10;

let worker: Worker | null = null;
let nextId = 1;
let queue: Promise<unknown> = Promise.resolve();

const newWorker = () => new Worker(new URL('./python.worker.ts', import.meta.url), { type: 'module' });

/**
 * Runs a Python program and returns what it printed. Runs are queued, one at a time. `onStatus` reports the
 * first-time downloads (Python, NumPy) and the start of the run itself.
 */
export function runPython(code: string, onStatus: (s: RunStatus) => void): Promise<RunResult> {
  const job = queue.then(() => runNow(code, onStatus));
  queue = job.catch(() => undefined);
  return job;
}

/** Lecture code after a lesson's first block relies on its `import numpy as np`; each block runs on its own. */
export const withNumpyImport = (code: string) =>
  /\bnp\./.test(code) && !/import numpy/.test(code) ? `import numpy as np\n\n${code}` : code;

function runNow(code: string, onStatus: (s: RunStatus) => void): Promise<RunResult> {
  return new Promise((resolve) => {
    const w = (worker ??= newWorker());
    const id = nextId++;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const kill = () => {
      w.terminate();
      if (worker === w) worker = null;
    };
    const finish = (r: RunResult) => {
      clearTimeout(timer);
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
      resolve(r);
    };
    const onMessage = (e: MessageEvent<WorkerMessage>) => {
      const m = e.data;
      if (m.id !== id) return;
      if (m.type === 'status') {
        onStatus(m.status);
        if (m.status === 'running')
          timer = setTimeout(() => {
            kill(); // the next run starts a fresh worker (Python then comes from the browser cache)
            finish({ out: '', timedOut: true });
          }, RUN_TIMEOUT_S * 1000);
      } else {
        if (m.loadFailed) kill();
        finish({ out: m.out, error: m.error });
      }
    };
    const onError = () => {
      kill();
      finish({ out: '', error: 'Python could not be started in this browser.' });
    };
    w.addEventListener('message', onMessage);
    w.addEventListener('error', onError);
    w.postMessage({ id, code });
  });
}
