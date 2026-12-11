// The address of a place in the course (src/lib/route.ts), the next step on the dashboard (src/lib/nextStep.ts),
// the course map and loading module by module (src/data/course.ts, content.ts), testing mode (src/tester.ts)
// the check of imported progress files (src/lib/progressCheck.ts), typed answers (src/lib/answer.ts) and the
// Python worker's text (src/lib/python.worker.js).
// Run with:  npm run test:state   (also part of npm run verify)
import assert from 'node:assert/strict';

/** localStorage for Node: the progress store module needs one when it is imported. */
const m = new Map();
globalThis.localStorage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
/** The stores (zustand persist) reach it as window.localStorage. */
globalThis.window ??= globalThis;

const { parseRoute, routeHash } = await import('../src/lib/route.ts');
const { checkProgress, readProgressFile, MAX_FILE_BYTES } = await import('../src/lib/progressCheck.ts');
const { PROGRESS_SCHEMA } = await import('../src/store/useProgress.ts');
const { LESSON_BY_ID } = await import('../src/data/questions.ts');

const { nextStep } = await import('../src/lib/nextStep.ts');
const { LESSONS, lessonsOf } = await import('../src/data/questions.ts');
const { MODULES } = await import('../src/data/modules.ts');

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

// ── The next step (Start / Continue card) ─────────────────────────────────────────────────────────────────────

const progress = (passed = [], read = [], extra = []) => ({
  completedNodes: Object.fromEntries(passed.map((k) => [k.includes(':') ? k : `lesson:${k}`, { bestCorrect: 6, total: 6, completedAt: '2026-12-01T10:00:00Z' }])),
  lecturesRead: Object.fromEntries(read.map((id) => [id, '2026-12-01T10:00:00Z'])),
  extraUnlocked: Object.fromEntries(extra.map((id) => [id, '2026-12-01T10:00:00Z'])),
});
const place = (lessonId, section = 0) => ({ lessonId, section, picks: {} });
const locked = () => false;
const la = lessonsOf('linalg').map((l) => l.id);

test('a newcomer starts with the first lecture of the course', () => {
  assert.deepEqual(nextStep(progress(), null, locked), { kind: 'lecture', lessonId: LESSONS[0].id, section: 0, resume: false });
});

test('a lecture left part-way continues at its section; then practice, or extra practice after a failed one', () => {
  const before = progress([la[1]]);
  assert.deepEqual(nextStep(before, place(la[2], 3), locked), { kind: 'lecture', lessonId: la[2], section: 3, resume: true });
  assert.deepEqual(nextStep(before, place(la[2], 0), locked), { kind: 'lecture', lessonId: la[2], section: 0, resume: true });
  assert.deepEqual(nextStep(progress([la[1]], [la[2]]), place(la[2], 3), locked), { kind: 'practice', lessonId: la[2] });
  assert.deepEqual(nextStep(progress([la[1]], [la[2]], [la[2]]), place(la[2]), locked), { kind: 'extra', lessonId: la[2] });
});

test('after a passed lesson comes the next one of its module, and the module test after the last', () => {
  assert.deepEqual(nextStep(progress([la[1], la[2]], [la[2]]), place(la[2]), locked), { kind: 'lecture', lessonId: la[3], section: 0, resume: false });
  assert.deepEqual(nextStep(progress(la, la), place(la.at(-1)), locked), { kind: 'test', moduleId: 'linalg' });
});

test('a place that no longer fits (locked after a reset, or unknown) gives way to the course order', () => {
  const first = { kind: 'lecture', lessonId: LESSONS[0].id, section: 0, resume: false };
  assert.deepEqual(nextStep(progress(), place(la[5], 2), locked), first);
  assert.deepEqual(nextStep(progress(), place('zz-99', 2), locked), first);
  const school = lessonsOf('school').map((l) => l.id);
  assert.deepEqual(nextStep(progress(school.filter((id) => id !== school[2])), null, locked), { kind: 'lecture', lessonId: school[2], section: 0, resume: false });
});

test('a lesson opened for testing on this device is continued too', () => {
  const tester = (key) => key === `lesson:${la[6]}`;
  assert.deepEqual(nextStep(progress(), place(la[6], 1), tester), { kind: 'lecture', lessonId: la[6], section: 1, resume: true });
});

test('with every lesson and module test passed there is no next step', () => {
  const all = [...LESSONS.map((l) => l.id), ...MODULES.filter((m) => lessonsOf(m.id).length).map((m) => `boss:${m.id}`)];
  assert.equal(nextStep(progress(all, LESSONS.map((l) => l.id)), place(la[0]), locked), null);
});

// ── The course map and loading module by module ────────────────────────────────────────────────────────────────

const { readdirSync, readFileSync } = await import('node:fs');
const course = await import('../src/data/course.ts');
const content = await import('../src/data/content.ts');
const session = await import('../src/lib/session.ts');
const { ALL_QUESTIONS } = await import('../src/data/questions.ts');

test('the course map lists every lesson and question of the course (npm run catalog)', () => {
  assert.deepEqual(
    course.LESSONS,
    LESSONS.map((l) => ({ id: l.id, moduleId: l.moduleId, title: l.title, blurb: l.blurb, minutes: l.minutes, sections: l.lecture.length, questions: l.questions.map((q) => q.id), extra: l.extra.map((q) => q.id) })),
  );
  assert.equal(Object.keys(course.LESSON_OF_QUESTION).length, ALL_QUESTIONS.length);
  for (const q of ALL_QUESTIONS) assert.equal(course.LESSON_OF_QUESTION[q.id].id, q.lessonId, q.id);
});

test('only the author\'s page takes the whole course at once: the app imports the map, and content on demand', () => {
  const files = readdirSync(new URL('../src', import.meta.url), { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !f.startsWith('data/lessons/'));
  assert.ok(files.includes('App.tsx') && files.includes('data/content.ts'));
  for (const f of files) {
    const text = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
    const whole = /from\s+'[^']*(?:data\/questions\.ts|\/questions\.ts|lessons\/[^']+)'/.test(text);
    assert.equal(whole, f === 'views/QuestionBrowser.tsx' || f === 'data/questions.ts', `${f} imports the whole course`);
    assert.ok(!/from\s+'[^']*QuestionBrowser\.tsx'/.test(text), `${f} imports the author's page with the app`);
  }
});

test('nothing is loaded at the start; a lesson\'s practice loads its module and no other', async () => {
  assert.equal(content.loadedLesson('sm-01'), undefined);
  assert.throws(() => content.lessonContent('sm-01'), /not loaded/);
  const qs = await session.buildLessonSession('sm-01');
  assert.deepEqual(qs.map((q) => q.id).sort(), course.LESSON_BY_ID['sm-01'].questions);
  assert.deepEqual(qs.map((q) => q.difficulty), [...qs.map((q) => q.difficulty)].sort(), 'easiest first');
  assert.equal(content.lessonContent('sm-02').id, 'sm-02', 'the rest of the module came along');
  assert.equal(content.loadedLesson(la[0]), undefined);
  const extra = await session.buildExtraSession('sm-01');
  assert.deepEqual(extra.map((q) => q.id).sort(), course.LESSON_BY_ID['sm-01'].extra);
  assert.ok(extra.every((q) => q.extra));
});

test('Mistakes load only the modules of the questions in the queue', async () => {
  const [pr, st] = [lessonsOf('probability')[0], lessonsOf('statistics')[0]];
  const entry = (day) => ({ misses: 1, correctStreak: 0, lastMissedAt: `2026-12-0${day}T10:00:00.000Z` });
  const mistakes = { [st.questions[0].id]: entry(3), [pr.questions[0].id]: entry(1), 'gone-01-1': entry(2), [pr.extra[0].id]: entry(4) };
  const one = await session.buildMistakes(mistakes, 'probability');
  assert.deepEqual(one.map((q) => q.id), [pr.questions[0].id, pr.extra[0].id], 'oldest first, this module only');
  assert.equal(content.loadedLesson(st.id), undefined);
  const all = await session.buildMistakes(mistakes);
  assert.deepEqual(all.map((q) => q.id), [pr.questions[0].id, st.questions[0].id, pr.extra[0].id], 'a question the course no longer has is left out');
  assert.equal(content.lessonContent(st.id).id, st.id);
  assert.deepEqual(await session.buildMistakes({}), []);
});

test('a module test and Review take their questions from the modules they need', async () => {
  const testQs = await session.buildModuleTest('optimization');
  assert.equal(testQs.length, 8);
  assert.ok(testQs.every((q) => q.moduleId === 'optimization' && q.difficulty >= 2 && !q.extra));
  assert.equal(content.loadedLesson(lessonsOf('calculus')[0].id), undefined);
  const ca = lessonsOf('calculus')[0].id;
  const review = await session.buildMixedReview([ca, 'no-such-lesson', 'sm-03']);
  assert.equal(review.length, 15);
  assert.deepEqual([...new Set(review.map((q) => q.lessonId))].sort(), [ca, 'sm-03'].sort());
  assert.deepEqual(await session.buildMixedReview([]), []);
  assert.equal(content.loadedLesson(lessonsOf('programming')[0].id), undefined, 'a module nobody asked for stays out');
});

// ── Testing mode ───────────────────────────────────────────────────────────────────────────────────────────────

// A browser that used Unlock before it had to be turned on with #tester: its unlocks are stored, the mode is not.
localStorage.setItem('mathds-tester-unlocks', JSON.stringify({ state: { keys: { 'lesson:la-07': true } }, version: 0 }));
const { useTesterUnlocks, takeTesterAddress, testerOpenNow, TESTER_HASH } = await import('../src/tester.ts');
const stored = () => JSON.parse(localStorage.getItem('mathds-tester-unlocks')).state;

test('learners see no Unlock: unlocks kept from before count only once #tester turns testing mode on', () => {
  assert.equal(useTesterUnlocks.getState().on, false);
  assert.equal(testerOpenNow('lesson:la-07'), false);
  for (const hash of ['', '#/', '#all', '#/lecture/la-01', '#Tester', '#tester/', '#/tester']) takeTesterAddress(hash);
  assert.equal(testerOpenNow('lesson:la-07'), false);
  takeTesterAddress(TESTER_HASH);
  assert.equal(TESTER_HASH, '#tester');
  assert.equal(testerOpenNow('lesson:la-07'), true);
  assert.equal(testerOpenNow('lesson:la-08'), false);
  assert.equal(stored().on, true, 'the mode is remembered in this browser');
  assert.equal(parseRoute(TESTER_HASH), null, 'the address itself leads home');
});

test('turning testing mode off locks again what was opened with it, also after a reload', () => {
  useTesterUnlocks.getState().unlock('boss:linalg');
  assert.equal(testerOpenNow('boss:linalg'), true);
  useTesterUnlocks.getState().turnOff();
  assert.equal(testerOpenNow('boss:linalg'), false);
  assert.deepEqual(stored(), { on: false, keys: {} });
  takeTesterAddress(TESTER_HASH);
  assert.equal(testerOpenNow('lesson:la-07'), false, 'turning it on again does not bring old unlocks back');
  useTesterUnlocks.getState().turnOff();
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

// ── Typed answers ──────────────────────────────────────────────────────────────────────────────────────────────

const { parseWholeNumber, cleanTyped, unreadable } = await import('../src/lib/answer.ts');

test('a typed answer keeps what was typed: "1/2", "1e2" and "2.5" are explained, never read as 12, 12 or 25', () => {
  for (const typed of ['1/2', '1e2', '2.5', '2,5']) {
    assert.equal(cleanTyped(typed), typed, typed);
    assert.equal(parseWholeNumber(cleanTyped(typed)), null, typed);
  }
  assert.match(unreadable('1/2'), /no decimals or fractions/);
  assert.match(unreadable('2.5'), /no decimals or fractions/);
  assert.match(unreadable('1e2'), /whole number, such as 12/);
});

test('a typed answer reads signs and pasted digit groups', () => {
  assert.equal(parseWholeNumber('−3'), -3);
  assert.equal(parseWholeNumber('-3'), -3);
  assert.equal(parseWholeNumber('+12'), 12);
  assert.ok(Object.is(parseWholeNumber('-0'), 0));
  assert.equal(parseWholeNumber(cleanTyped(' 1 000 000 ')), 1_000_000); // pasted with spaces
  assert.equal(parseWholeNumber(cleanTyped('1\u00a0000')), 1000); // pasted with a non-breaking space
  assert.equal(cleanTyped('12abc'), '12'); // letters typed by mistake (H, C, N are shortcuts)
  assert.equal(parseWholeNumber('1234567890123'), null); // longer than any answer
});

// ── The Python worker ──────────────────────────────────────────────────────────────────────────────────────────

test('the Python worker is self-contained, so it can start from a data: address with an origin of its own', () => {
  const source = readFileSync(new URL('../src/lib/python.worker.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /^\s*import\s/m, 'a static import cannot be resolved from a data: address');
  assert.doesNotMatch(source, /import\(\s*['"`]\./, 'a relative import cannot be resolved from a data: address');
  assert.match(source, /postMessage\(\{ type: 'hello', origin: self\.origin \}\)/, 'the page waits for the hello');
  for (const name of ['indexedDB', 'caches', 'Worker', 'BroadcastChannel']) assert.ok(source.includes(`'${name}'`), `${name} is taken away`);
  const page = readFileSync(new URL('../src/lib/python.ts', import.meta.url), 'utf8');
  assert.match(page, /data:text\/javascript/, 'the page starts the worker from a data: address');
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
console.log(failed ? `\n${failed} of ${tests.length} address, next-step, loading, testing-mode, import, typed-answer and Python tests failed.` : `\nAll ${tests.length} address, next-step, loading, testing-mode, import, typed-answer and Python tests passed.`);
process.exit(failed ? 1 : 0);
