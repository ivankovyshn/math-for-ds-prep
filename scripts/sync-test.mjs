// Progress sync between devices (src/lib/sync.ts), tested with an in-memory profile document and several clients.
// Run with:  npm run test:sync   (also part of npm run verify)
//
// Each client is one browser: its own localStorage, its own progress, the real sync engine. The server runs
// transactions the way Firestore does: a transaction whose document changed while it ran is run again.
// Not covered here: the Firestore rules (another learner's document is refused); see firestore.rules.
import assert from 'node:assert/strict';

/** localStorage for Node: the progress store module needs one when it is imported. */
function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
globalThis.localStorage = memoryStorage();

const { answered, cleanProgress, emptyProgress, PROGRESS_SCHEMA } = await import('../src/store/useProgress.ts');
const { createSync, synced } = await import('../src/lib/sync.ts');
const { markReplacedIn, readFlagIn, OWNER_KEY } = await import('../src/lib/syncFlag.ts');

const tick = () => new Promise((r) => setTimeout(r, 0));
let clock = Date.parse('2026-12-01T10:00:00Z');
const now = () => new Date((clock += 1000)).toISOString();

function makeServer() {
  const docs = new Map();
  const versions = new Map();
  const version = (uid) => versions.get(uid) ?? 0;
  const server = {
    /** Transactions and plain reads run so far. */
    transactions: 0,
    reads: 0,
    async read(uid, online) {
      if (!online()) throw Object.assign(new Error('offline'), { code: 'unavailable' });
      server.reads++;
      const doc = docs.has(uid) ? { ...docs.get(uid) } : null;
      await tick();
      return doc;
    },
    async transact(uid, step, online) {
      server.transactions++;
      for (let attempt = 0; attempt < 5; attempt++) {
        if (!online()) throw Object.assign(new Error('offline'), { code: 'unavailable' });
        const seen = version(uid);
        const doc = docs.has(uid) ? { ...docs.get(uid) } : null;
        await tick(); // another client's transaction can run here
        const out = step(doc);
        await tick();
        if (!out) return;
        if (version(uid) !== seen) continue; // the document changed meanwhile: run again on the newer one
        docs.set(uid, out);
        versions.set(uid, seen + 1);
        return;
      }
      throw new Error('too much contention');
    },
    remove(uid) {
      docs.delete(uid);
      versions.set(uid, version(uid) + 1);
    },
    has: (uid) => docs.has(uid),
    lessons(uid) {
      const d = docs.get(uid);
      return d ? Object.keys(JSON.parse(d.json).completedNodes).map((k) => k.replace('lesson:', '')).sort() : null;
    },
    mistakes(uid) {
      return Object.keys(JSON.parse(docs.get(uid).json).mistakes).sort();
    },
  };
  return server;
}

function makeClient(server) {
  const storage = memoryStorage();
  let state = { ...emptyProgress(), theme: 'dark' };
  let online = true;
  const engine = createSync({
    transact: (uid, step) => server.transact(uid, step, () => online),
    read: (uid) => server.read(uid, () => online),
    getLocal: () => state,
    setLocal: (data) => (state = { ...state, ...synced(data) }),
    storage,
    parse: (json, schema, theme) => cleanProgress({ ...JSON.parse(json), schema, theme }),
    schema: PROGRESS_SCHEMA,
    empty: emptyProgress(),
  });
  const change = (patch) => {
    state = { ...state, ...patch };
    engine.changed();
  };
  return {
    engine,
    storage,
    get lessons() {
      return Object.keys(state.completedNodes).map((k) => k.replace('lesson:', '')).sort();
    },
    get mistakes() {
      return Object.keys(state.mistakes).sort();
    },
    online: (v) => (online = v),
    complete: (lesson) => change({ completedNodes: { ...state.completedNodes, [`lesson:${lesson}`]: { bestCorrect: 6, total: 6, completedAt: now() } } }),
    answer: (q, correct, inReview = false) => change(answered(state, q, correct, inReview, undefined, now())),
    reset() {
      markReplacedIn(storage);
      change(emptyProgress());
    },
    signIn: (uid) => engine.signIn(uid),
    sync: () => engine.sync(),
    /** As cloud.ts: save what is pending (if it can), then sign out. */
    async signOut() {
      if (readFlagIn(storage)?.dirty) await engine.sync().catch(() => undefined);
      engine.signedOut();
    },
    /** As cloud.ts: delete the profile copy, then sign out. */
    async deleteCopy(uid) {
      engine.stop();
      await engine.exclusive(async () => server.remove(uid));
      engine.signedOut();
    },
  };
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('two devices finish different lessons at the same time: both lessons are kept', async () => {
  const server = makeServer();
  const laptop = makeClient(server);
  const phone = makeClient(server);
  await Promise.all([laptop.signIn('u'), phone.signIn('u')]);
  laptop.complete('sm-01');
  phone.complete('sm-02');
  await Promise.all([laptop.sync(), phone.sync()]); // the two saves race
  assert.deepEqual(server.lessons('u'), ['sm-01', 'sm-02']);
  await Promise.all([laptop.sync(), phone.sync()]); // each comes back to the tab
  assert.deepEqual(laptop.lessons, ['sm-01', 'sm-02']);
  assert.deepEqual(phone.lessons, ['sm-01', 'sm-02']);

  // One after the other, the second one not having fetched the first one's save.
  laptop.complete('sm-03');
  await laptop.sync();
  phone.complete('sm-04');
  await phone.sync();
  assert.deepEqual(server.lessons('u'), ['sm-01', 'sm-02', 'sm-03', 'sm-04']);
});

test('a device with nothing to save fetches the profile with a plain read; a change during it is kept', async () => {
  const server = makeServer();
  const laptop = makeClient(server);
  const phone = makeClient(server);
  await laptop.signIn('u');
  await phone.signIn('u');
  phone.complete('sm-01');
  await phone.sync();
  const transactions = server.transactions;
  await laptop.sync(); // the laptop page stays in view: the minute's fetch
  assert.equal(server.transactions, transactions);
  assert.deepEqual(laptop.lessons, ['sm-01']);

  phone.complete('sm-02');
  await phone.sync();
  const fetching = laptop.sync();
  laptop.complete('sm-03'); // while the profile copy is on its way
  await fetching;
  assert.deepEqual(laptop.lessons, ['sm-01', 'sm-02', 'sm-03']);
  await laptop.sync(); // saved in a transaction
  assert.deepEqual(server.lessons('u'), ['sm-01', 'sm-02', 'sm-03']);
  await phone.sync();
  assert.deepEqual(phone.lessons, ['sm-01', 'sm-02', 'sm-03']);
});

test('a change made while a save is running is kept and saved next', async () => {
  const server = makeServer();
  const laptop = makeClient(server);
  await laptop.signIn('u');
  laptop.complete('sm-01');
  const saving = laptop.sync();
  await tick();
  laptop.complete('sm-02');
  await saving;
  assert.deepEqual(laptop.lessons, ['sm-01', 'sm-02']);
  assert.equal(readFlagIn(laptop.storage).dirty, true);
  await laptop.sync();
  assert.deepEqual(server.lessons('u'), ['sm-01', 'sm-02']);
  assert.equal(readFlagIn(laptop.storage).dirty, false);
});

test('another account on a shared browser sees only its own progress', async () => {
  const server = makeServer();
  const own = makeClient(server); // B's own device
  await own.signIn('B');
  own.complete('sm-05');
  await own.sync();

  const shared = makeClient(server);
  await shared.signIn('A');
  shared.complete('sm-01');
  await shared.sync();
  await shared.signOut();
  assert.equal(shared.storage.getItem(OWNER_KEY), 'A'); // A's progress stays here after signing out

  await shared.signIn('B');
  assert.deepEqual(server.lessons('B'), ['sm-05']);
  assert.deepEqual(shared.lessons, ['sm-05']);
  assert.deepEqual(server.lessons('A'), ['sm-01']);

  await shared.signOut();
  await shared.signIn('A');
  assert.deepEqual(shared.lessons, ['sm-01']);
  assert.deepEqual(server.lessons('B'), ['sm-05']);
});

test("an account's unsaved progress is put aside, not lost, when another account signs in", async () => {
  const server = makeServer();
  const shared = makeClient(server);
  await shared.signIn('A');
  shared.complete('sm-01');
  await shared.sync();
  shared.online(false);
  shared.complete('sm-02'); // never reaches A's profile before A signs out
  await shared.signOut();
  shared.online(true);

  await shared.signIn('B');
  assert.deepEqual(server.lessons('B'), []);
  assert.deepEqual(shared.lessons, []);

  await shared.signOut();
  await shared.signIn('A');
  assert.deepEqual(server.lessons('A'), ['sm-01', 'sm-02']);
});

test("a guest's progress goes into the first account that signs in", async () => {
  const server = makeServer();
  const own = makeClient(server);
  await own.signIn('B');
  own.complete('sm-05');
  await own.sync();

  const guest = makeClient(server);
  guest.complete('sm-03');
  await guest.signIn('B');
  assert.deepEqual(server.lessons('B'), ['sm-03', 'sm-05']);
  assert.deepEqual(guest.lessons, ['sm-03', 'sm-05']);
});

test('a mistake fixed offline does not come back from the profile; a new miss opens it again', async () => {
  const server = makeServer();
  const laptop = makeClient(server);
  const phone = makeClient(server);
  await laptop.signIn('u');
  laptop.answer('q1', false);
  await laptop.sync();
  await phone.signIn('u');
  assert.deepEqual(phone.mistakes, ['q1']);

  laptop.online(false);
  laptop.answer('q1', true, true);
  laptop.answer('q1', true, true); // two in a row in Review: cleared
  assert.deepEqual(laptop.mistakes, []);
  phone.complete('sm-01'); // the phone has its own unsaved change, and still the old mistake
  laptop.online(true);
  await laptop.sync();
  assert.deepEqual(laptop.mistakes, []);
  assert.deepEqual(server.mistakes('u'), []);

  await phone.sync(); // merges: its old record of q1 is older than the clearing
  assert.deepEqual(phone.mistakes, []);
  assert.deepEqual(server.mistakes('u'), []);

  phone.answer('q1', false);
  await phone.sync();
  await laptop.sync();
  assert.deepEqual(server.mistakes('u'), ['q1']);
  assert.deepEqual(laptop.mistakes, ['q1']);
});

test('a profile copy deleted on one device is not saved again by another', async () => {
  const server = makeServer();
  const laptop = makeClient(server);
  const phone = makeClient(server);
  await laptop.signIn('u');
  laptop.complete('sm-01');
  await laptop.sync();
  await phone.signIn('u');

  await laptop.deleteCopy('u');
  assert.equal(server.has('u'), false);

  assert.equal(await phone.sync(), 'deleted'); // coming back to the tab
  assert.equal(server.has('u'), false);
  assert.equal(phone.engine.uid, null);
  assert.equal(readFlagIn(phone.storage), null);
  assert.deepEqual(phone.lessons, ['sm-01']); // the progress in that browser stays

  await phone.signIn('u'); // signing in again starts a new copy
  assert.deepEqual(server.lessons('u'), ['sm-01']);
});

test('a reset replaces the profile copy, and other devices take it without bringing old progress back', async () => {
  const server = makeServer();
  const laptop = makeClient(server);
  const phone = makeClient(server);
  const tablet = makeClient(server);
  await laptop.signIn('u');
  laptop.complete('sm-01');
  laptop.complete('sm-02');
  await laptop.sync();
  await phone.signIn('u');
  await tablet.signIn('u');

  laptop.reset();
  await laptop.sync();
  assert.deepEqual(server.lessons('u'), []);

  await phone.sync(); // nothing unsaved there
  assert.deepEqual(phone.lessons, []);

  tablet.complete('sm-03'); // unsaved, made before it learned of the reset
  await tablet.sync();
  assert.deepEqual(server.lessons('u'), []);
  assert.deepEqual(tablet.lessons, []);

  laptop.complete('sm-04'); // after the reset, everything merges again
  await laptop.sync();
  await phone.sync();
  assert.deepEqual(phone.lessons, ['sm-04']);
});

test('a browser that synced before this version (flag without epoch) keeps syncing', async () => {
  const server = makeServer();
  const laptop = makeClient(server);
  await laptop.signIn('u');
  laptop.complete('sm-01');
  await laptop.sync();
  laptop.storage.setItem('mathds-account', JSON.stringify({ uid: 'u', dirty: false })); // the old bookkeeping
  laptop.complete('sm-02');
  await laptop.sync();
  assert.deepEqual(server.lessons('u'), ['sm-01', 'sm-02']);
});

test('a browser signed in before this version knows whose progress it holds once the sign-in is restored', async () => {
  const server = makeServer();
  const shared = makeClient(server);
  await shared.signIn('A');
  shared.complete('sm-01');
  await shared.sync();
  shared.storage.removeItem(OWNER_KEY); // as left by the older version
  shared.storage.setItem('mathds-account', JSON.stringify({ uid: 'A', dirty: false }));
  await shared.signIn('A'); // the page opens and Firebase restores A's sign-in
  await shared.signOut();
  await shared.signIn('B');
  assert.deepEqual(server.lessons('B'), []);
});

let failed = 0;
for (const [name, fn] of tests) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failed++;
    console.log(`  ✗ ${name}\n    ${e.message.split('\n').join('\n    ')}`);
  }
}
console.log(failed ? `\n${failed} of ${tests.length} sync tests failed.` : `\nAll ${tests.length} sync tests passed.`);
process.exit(failed ? 1 : 0);
