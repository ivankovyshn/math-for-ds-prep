export type RunStatus = 'loading-python' | 'loading-numpy' | 'running';
export interface RunResult {
  out: string;
  error?: string;
  timedOut?: boolean;
}

/** A program that runs longer than this is stopped (most likely an endless loop). */
export const RUN_TIMEOUT_S = 10;
/** A worker that has not said hello by then did not start. */
const START_TIMEOUT_MS = 10_000;

/**
 * Where the worker runs. 'own-origin': started from a data: address, the browser gives it an origin of its own,
 * so the learner's code cannot read the site's storage (the sign-in, the progress). 'site-origin': a browser
 * that cannot start such a worker gets one from a blob: address, with the site's origin, as before; the worker
 * then takes the storage away from itself before any code runs.
 */
type Place = 'own-origin' | 'site-origin';
let place: Place | undefined;
/** What the browser reported, for the console: 'null' is an origin of its own. */
let reportedOrigin: string | undefined;

let worker: Promise<Worker> | null = null;
let nextId = 1;
let queue: Promise<unknown> = Promise.resolve();

const STATUSES: RunStatus[] = ['loading-python', 'loading-numpy', 'running'];

function start(where: Place, workerSource: string): Promise<Worker> {
  const url =
    where === 'own-origin'
      ? `data:text/javascript;charset=utf-8,${encodeURIComponent(workerSource)}`
      : URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
  return new Promise<Worker>((resolve, reject) => {
    let w: Worker;
    try {
      w = new Worker(url, { type: 'module' });
    } catch (error) {
      reject(error);
      return;
    }
    const settle = () => {
      clearTimeout(timer);
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
      if (where === 'site-origin') URL.revokeObjectURL(url);
    };
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type !== 'hello') return;
      settle();
      reportedOrigin = String(e.data.origin);
      resolve(w);
    };
    const onError = () => {
      settle();
      w.terminate();
      reject(new Error(`The Python worker did not start (${where}).`));
    };
    const timer = setTimeout(onError, START_TIMEOUT_MS);
    w.addEventListener('message', onMessage);
    w.addEventListener('error', onError);
  });
}

/** The first start decides the place for the rest of the visit; only a browser that refuses data: workers gets the site's origin. */
async function startWorker(): Promise<Worker> {
  // The worker's text comes in its own small file, fetched with the first run.
  const { default: source } = await import('./python.worker.js?raw');
  if (place) return start(place, source);
  try {
    const w = await start('own-origin', source);
    place = 'own-origin';
    return w;
  } catch (error) {
    console.warn('This browser cannot give Python an origin of its own; it runs with the site origin.', error);
    place = 'site-origin';
    return start(place, source);
  }
}

/** For the console and the tests: where Python runs in this visit, once it has started. */
export const pythonPlace = () => ({ place, origin: reportedOrigin });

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

async function runNow(code: string, onStatus: (s: RunStatus) => void): Promise<RunResult> {
  const starting = (worker ??= startWorker());
  let w: Worker;
  try {
    w = await starting;
  } catch {
    if (worker === starting) worker = null;
    return { out: '', error: 'Python could not be started in this browser.' };
  }
  return new Promise((resolve) => {
    const id = nextId++;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const kill = () => {
      w.terminate();
      if (worker === starting) worker = null; // the next run starts a fresh worker (Python then comes from the browser cache)
    };
    const finish = (r: RunResult) => {
      clearTimeout(timer);
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
      resolve(r);
    };
    // The worker runs code the learner may have pasted from anywhere, so what it sends is checked, not trusted.
    const onMessage = (e: MessageEvent) => {
      const m: unknown = e.data;
      if (typeof m !== 'object' || m === null || (m as { id?: unknown }).id !== id) return;
      const { type, status, out, error, loadFailed } = m as Record<string, unknown>;
      if (type === 'status') {
        if (!STATUSES.includes(status as RunStatus)) return;
        onStatus(status as RunStatus);
        if (status === 'running' && timer === undefined)
          timer = setTimeout(() => {
            kill();
            finish({ out: '', timedOut: true });
          }, RUN_TIMEOUT_S * 1000);
      } else if (type === 'done') {
        if (loadFailed === true) kill();
        finish({ out: typeof out === 'string' ? out : '', error: typeof error === 'string' ? error : undefined });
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
