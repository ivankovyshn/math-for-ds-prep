/**
 * Runs Python in the browser with Pyodide, in a worker so that a long or endless loop cannot freeze the page
 * (the page terminates the worker after a timeout). Pyodide (~10 MB) is fetched from the CDN on the first run
 * only; NumPy is fetched the first time a program imports it.
 *
 * Plain JavaScript, imported as text: python.ts starts it from a data: address, which gives the worker an
 * origin of its own, apart from the site's. The learner's code, and code pasted from anywhere, then cannot
 * reach the learner's sign-in or progress. Messages: in { id, code }; out { type: 'hello', origin } once at the
 * start, then { id, type: 'status', status } and { id, type: 'done', out, error?, loadFailed? } for each run.
 */
const INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
/** Printed output beyond this many characters is dropped (a runaway loop should not fill the page). */
const OUTPUT_LIMIT = 20_000;

// A second guard, for a browser that gives the worker the site's origin after all: a program has no use for
// storage, for more workers or for channels to the site's pages, so they are taken away before any code runs.
for (const name of ['indexedDB', 'caches', 'cookieStore', 'Worker', 'SharedWorker', 'BroadcastChannel']) {
  for (let o = self; o; o = Object.getPrototypeOf(o)) {
    try {
      delete o[name];
    } catch {
      // not deletable here; the origin of its own still guards it
    }
  }
}

let pyodide = null;
let out = '';
const decoder = new TextDecoder();
const write = (buffer) => {
  if (out.length < OUTPUT_LIMIT) {
    out += decoder.decode(buffer, { stream: true });
    if (out.length >= OUTPUT_LIMIT) out = `${out.slice(0, OUTPUT_LIMIT)}\n… (output cut off)`;
  }
  return buffer.length;
};

async function load() {
  const { loadPyodide } = await import(`${INDEX_URL}pyodide.mjs`);
  const py = await loadPyodide({ indexURL: INDEX_URL });
  py.setStdout({ write });
  py.setStderr({ write });
  return py;
}

/** Keeps only the frames of the learner's own code: Pyodide's internal frames mean nothing to them. */
function tidyTraceback(message) {
  const lines = message.trimEnd().split('\n');
  const first = lines.findIndex((l) => l.includes('File "<exec>"'));
  return first < 0 ? lines[lines.length - 1] : ['Traceback (most recent call last):', ...lines.slice(first)].join('\n').replaceAll('"<exec>"', '"your code"');
}

self.onmessage = async (e) => {
  const { id, code } = e.data;
  const post = (m) => self.postMessage(m);
  out = '';
  let py;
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

self.postMessage({ type: 'hello', origin: self.origin });
