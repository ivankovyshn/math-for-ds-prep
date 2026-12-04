// The address of a place in the course (src/lib/route.ts) and the check of imported progress files
// (src/lib/progressCheck.ts). Run with:  npm run test:state   (also part of npm run verify)
import assert from 'node:assert/strict';

/** localStorage for Node: the progress store module needs one when it is imported. */
const m = new Map();
globalThis.localStorage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };

const { parseRoute, routeHash } = await import('../src/lib/route.ts');
const { checkProgress, readProgressFile, MAX_FILE_BYTES } = await import('../src/lib/progressCheck.ts');
const { PROGRESS_SCHEMA } = await import('../src/store/useProgress.ts');
const { LESSON_BY_ID } = await import('../src/data/questions.ts');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

// ── Addresses ──────────────────────────────────────────────────────────────────────────────────────────────────

test('every place has an address that leads back to it', () => {
  const sections = LESSON_BY_ID['la-03'].lecture.length;
  for (const r of [
    { name: 'home' },
    { name: 'lecture', lessonId: 'la-03', section: 0 },
    { name: 'lecture', lessonId: 'la-03', section: sections - 1 },
    { name: 'practice', lessonId: 'ca-02b' },
    { name: 'extra', lessonId: 'sm-01' },
    { name: 'test', moduleId: 'linalg' },
    { name: 'mistakes' },
    { name: 'mistakes', moduleId: 'school' },
    { name: 'review' },
  ])
    assert.deepEqual(parseRoute(routeHash(r)), r, routeHash(r));
});

test('a lecture address counts sections from 1, and a section past the end is the last one', () => {
  assert.equal(routeHash({ name: 'lecture', lessonId: 'la-03', section: 3 }), '#/lecture/la-03/4');
  const last = LESSON_BY_ID['la-03'].lecture.length - 1;
  assert.deepEqual(parseRoute('#/lecture/la-03/99'), { name: 'lecture', lessonId: 'la-03', section: last });
});

test('an address that names nothing in the course is not a place', () => {
  for (const hash of ['#all', '#/lecture/nope', '#/lecture/la-03/0', '#/lecture/la-03/x', '#/practice/la-03/2', '#/test/nope', '#/review/x', '#/lecture/constructor', '#/test/__proto__', '#/somewhere'])
    assert.equal(parseRoute(hash), null, hash);
  for (const hash of ['', '#', '#/']) assert.deepEqual(parseRoute(hash), { name: 'home' });
});

// ── Imported files ─────────────────────────────────────────────────────────────────────────────────────────────

const t = (day, time = '10:00:00.000') => `2026-12-${String(day).padStart(2, '0')}T${time}Z`;
const sound = () => ({
  schema: PROGRESS_SCHEMA,
  streakCount: 2,
  lastActiveDate: '2026-12-03',
  activeDays: ['2026-12-01', '2026-12-02', '2026-12-03'],
  longestStreak: 2,
  completedNodes: { 'lesson:sm-01': { bestCorrect: 6, total: 6, completedAt: t(1) }, 'boss:school': { bestCorrect: 7, total: 8, completedAt: t(3) } },
  lecturesRead: { 'sm-01': t(1), 'sm-02': t(2) },
  extraUnlocked: {},
  mistakes: { 'sm-02-3': { misses: 1, correctStreak: 0, lastMissedAt: t(2), seed: 1591561696 } },
  mistakesCleared: { 'sm-01-2': t(3) },
  theme: 'light',
});
const read = (x) => readProgressFile(typeof x === 'string' ? x : JSON.stringify(x));
const refused = (x, why) => {
  const r = read(x);
  assert.equal(r.ok, false, `accepted: ${JSON.stringify(x).slice(0, 80)}`);
  assert.match(r.reason, why);
  assert.match(r.reason, /The progress here was not changed\.$/);
};

test('an export is accepted as it is, and described before it replaces anything', () => {
  const r = read(sound());
  assert.equal(r.ok, true);
  const { schema: _schema, ...data } = sound();
  assert.deepEqual(r.data, data);
  assert.equal(r.summary, '1 lesson passed, 1 module test passed, 2 lectures read, 1 open mistake, 3 days practised, the last on 2026-12-03');
});

test('an export from an older version (no schema, fewer fields, retired ones) is accepted and upgraded', () => {
  const old = { xp: 120, examResults: [], streakCount: 1, lastActiveDate: '2026-11-20', completedNodes: { 'lesson:la-01': { bestCorrect: 5, total: 6, completedAt: t(1) } }, mistakes: {}, theme: 'dark' };
  const r = read(old);
  assert.equal(r.ok, true);
  assert.deepEqual(r.data.activeDays, ['2026-11-20']);
  assert.equal('xp' in r.data, false);
});

test('ids this version does not know are kept (a newer version of the course may have them)', () => {
  const x = sound();
  x.completedNodes['lesson:zz-99'] = { bestCorrect: 6, total: 6, completedAt: t(2) };
  x.mistakes['zz-99-1'] = { misses: 2, correctStreak: 1, lastMissedAt: t(2) };
  const r = read(x);
  assert.equal(r.ok, true);
  assert.ok(r.data.completedNodes['lesson:zz-99'] && r.data.mistakes['zz-99-1']);
});

test('a file that is not a progress export is refused', () => {
  refused('not json at all', /not a Math Foundations of Data Science progress export/);
  refused({ hello: 'world' }, /not a Math Foundations of Data Science progress export/);
  refused([1, 2, 3], /not a Math Foundations of Data Science progress export/);
  refused({ ...sound(), schema: PROGRESS_SCHEMA + 1 }, /newer version of the course/);
  assert.equal(readProgressFile('', MAX_FILE_BYTES + 1).ok, false);
});

test('a damaged file is refused as a whole, naming what is wrong', () => {
  const broken = [
    [(x) => (x.mistakes['sm-02-3'].lastMissedAt = 5), /damaged\. 1 entry in mistakes cannot be read \(the first: "sm-02-3"\)/],
    [(x) => (x.mistakes['sm-02-3'].misses = 0), /in mistakes cannot be read/],
    [(x) => (x.mistakes['sm-02-3'].seed = 'x'), /in mistakes cannot be read/],
    [(x) => (x.completedNodes['lesson:sm-01'].total = 'six'), /in completedNodes cannot be read/],
    [(x) => (x.completedNodes['lesson:sm-01'].completedAt = 'yesterday'), /in completedNodes cannot be read/],
    [(x) => (x.completedNodes['sm-01'] = x.completedNodes['lesson:sm-01']), /in completedNodes cannot be read \(the first: "sm-01"\)/],
    [(x) => (x.completedNodes = []), /completedNodes is not a list of entries/i],
    [(x) => (x.lecturesRead['sm-01'] = true), /in lecturesRead cannot be read/],
    [(x) => (x.mistakesCleared = 'none'), /mistakesCleared is not a list of entries/i],
    [(x) => x.activeDays.push('2026-02-30'), /1 day in activeDays is not a date/i],
    [(x) => (x.lastActiveDate = '03.12.2026'), /lastActiveDate is not a date/i],
    [(x) => (x.streakCount = -1), /streakCount is not a whole number/i],
    [(x) => (x.longestStreak = 1.5), /longestStreak is not a whole number/i],
    [(x) => (x.theme = 'blue'), /theme is neither dark nor light/i],
    [(x) => (x.schema = 'five'), /schema is not a layout version/i],
  ];
  for (const [spoil, why] of broken) {
    const x = sound();
    spoil(x);
    refused(x, why);
  }
  const x = sound();
  x.streakCount = 'many';
  x.theme = 'blue';
  refused(x, /, and 1 more problem\. The progress/);
});

test('the profile copy keeps its sound entries and leaves out the damaged ones', () => {
  const x = sound();
  x.mistakes['sm-02-4'] = { misses: 'two' };
  x.activeDays.push('not a day');
  const { problems, data } = checkProgress(x);
  assert.equal(problems.length, 2);
  assert.deepEqual(Object.keys(data.mistakes), ['sm-02-3']);
  assert.deepEqual(data.activeDays, ['2026-12-01', '2026-12-02', '2026-12-03']);
  assert.deepEqual(data.completedNodes, sound().completedNodes);
  assert.deepEqual(checkProgress('"text"').data, {});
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
console.log(failed ? `\n${failed} of ${tests.length} address and import tests failed.` : `\nAll ${tests.length} address and import tests passed.`);
process.exit(failed ? 1 : 0);
