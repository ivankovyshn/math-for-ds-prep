/**
 * Runs Python in the browser with Pyodide, in a worker so that a long or endless loop cannot freeze the page
 * (the main thread terminates the worker after a timeout). Pyodide (~10 MB) is fetched from the CDN on the
 * first run only; NumPy is fetched the first time a program imports it.
 */
const INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
/** Printed output beyond this many characters is dropped (a runaway loop should not fill the page). */
const OUTPUT_LIMIT = 20_000;

interface PyProxy {
  destroy(): void;
}
interface Pyodide {
  globals: { get(name: string): () => PyProxy };
  loadedPackages: Record<string, string>;
  loadPackagesFromImports(code: string, options?: { messageCallback?: (m: string) => void; errorCallback?: (m: string) => void }): Promise<unknown>;
  runPythonAsync(code: string, options: { globals: PyProxy }): Promise<unknown>;
  setStdout(options: { write: (buffer: Uint8Array) => number }): void;
  setStderr(options: { write: (buffer: Uint8Array) => number }): void;
}

export type WorkerStatus = 'loading-python' | 'loading-numpy' | 'running';
export type WorkerMessage =
  | { id: number; type: 'status'; status: WorkerStatus }
  | { id: number; type: 'done'; out: string; error?: string; loadFailed?: boolean };

let pyodide: Promise<Pyodide> | null = null;
let out = '';
const decoder = new TextDecoder();
const write = (buffer: Uint8Array) => {
  if (out.length < OUTPUT_LIMIT) {
    out += decoder.decode(buffer, { stream: true });
    if (out.length >= OUTPUT_LIMIT) out = `${out.slice(0, OUTPUT_LIMIT)}\n… (output cut off)`;
  }
  return buffer.length;
};

async function load(): Promise<Pyodide> {
  const { loadPyodide } = (await import(/* @vite-ignore */ `${INDEX_URL}pyodide.mjs`)) as {
    loadPyodide: (options: { indexURL: string }) => Promise<Pyodide>;
  };
  const py = await loadPyodide({ indexURL: INDEX_URL });
  py.setStdout({ write });
  py.setStderr({ write });
  return py;
}

/** Keeps only the frames of the learner's own code: Pyodide's internal frames mean nothing to them. */
function tidyTraceback(message: string): string {
  const lines = message.trimEnd().split('\n');
  const first = lines.findIndex((l) => l.includes('File "<exec>"'));
  return first < 0 ? lines[lines.length - 1] : ['Traceback (most recent call last):', ...lines.slice(first)].join('\n').replaceAll('"<exec>"', '"your code"');
}

/** The worker's global scope (the project's TypeScript setup has the DOM types, not the worker ones). */
const scope = self as unknown as {
  onmessage: (e: MessageEvent<{ id: number; code: string }>) => void;
  postMessage: (m: WorkerMessage) => void;
};

scope.onmessage = async (e) => {
  const { id, code } = e.data;
  const post = (m: WorkerMessage) => scope.postMessage(m);
  out = '';
  let py: Pyodide;
  try {
    if (!pyodide) {
      post({ id, type: 'status', status: 'loading-python' });
      pyodide = load();
      pyodide.catch(() => (pyodide = null)); // a failed download is retried on the next run
    }
    py = await pyodide;
    if (/^\s*(import|from)\s+numpy\b/m.test(code) && !py.loadedPackages.numpy) post({ id, type: 'status', status: 'loading-numpy' });
    // Pyodide's own progress messages ("Loading numpy") are not part of the program's output.
    await py.loadPackagesFromImports(code, { messageCallback: () => {}, errorCallback: () => {} });
  } catch {
    post({ id, type: 'done', out: '', error: 'Python could not be loaded. Check the internet connection and try again.', loadFailed: true });
    return;
  }
  out = '';
  post({ id, type: 'status', status: 'running' });
  const globals = py.globals.get('dict')(); // every run starts from a clean slate
  try {
    await py.runPythonAsync(code, { globals });
    post({ id, type: 'done', out });
  } catch (err) {
    post({ id, type: 'done', out, error: tidyTraceback(err instanceof Error ? err.message : String(err)) });
  } finally {
    globals.destroy();
  }
};
