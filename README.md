# Math Foundations of Data Science

A gamified course in the mathematics behind data science and machine learning. Every lesson starts with a short lecture
(5–8 minutes: key ideas, formulas, diagrams and worked examples) and ends with practice questions that train
reasoning from first principles and spotting the trap in a tempting wrong answer.

Runs entirely in the browser. No account, no server, no API keys.

## What is inside

- **Modules** — School Maths Toolkit (Module 0), Mathematical Language, Linear Algebra, Calculus & Analysis,
  Probability, Statistics, Optimization, Programming Foundations: 56 lessons in all (5, 7, 12, 9, 7, 5, 5 and 6).
  A module without lessons would show its `planned` titles as "coming soon".
- **Split lessons** — five topics that were too much for one lecture are taught in two lessons each: complex
  arithmetic / polar form and roots, the derivative / differentiation rules and extrema, the integral / integration
  techniques, discrete / continuous distributions, SVD / PCA. Saved progress is upgraded once: a learner who passed
  the original lesson keeps both halves, and saved mistakes follow the questions that moved (`src/data/renamed.ts`).
- **Module 0, School Maths Toolkit** — fractions and powers, quadratic equations, lines and 2×2 systems,
  exponentials and logarithms, trigonometry. Its lessons are all open from the start (`freeOrder`), and lectures
  that rely on them show "Uses school maths" links at the top (`src/data/prereqs.ts`).
- **Lessons** — lecture → Practice 1 → (Extra practice if needed) → next lesson. The lecture is shown one
  section at a time, with definition / key-fact / trap boxes, step-by-step worked examples and 2–3 quick checks:
  multiple-choice questions with an instant explanation and no hearts. Answering a section's quick checks
  opens the next section; reading to the end, with the last section's checks answered, unlocks the practice.
  While a check waits for an answer, the Next button says so and scrolls to it.
- **Practice 1** — 6 questions per lesson, easiest first, 3 hearts, a counter of correct answers in a row. At most one mistake
  passes the lesson.
- **Typed answers** — in 46 practice questions the learner types the answer instead of picking it: at most two
  per lesson, only at levels 2–3, and only where the answer is a whole number in every variant (a determinant, a
  count, a derivative at a point), so there is no confusion over decimals and fractions. A typed number that
  equals a distractor gets that distractor's trap explanation; text that is not a whole number (`2.5`, `1/2`) is
  explained under the field and costs no heart. On touch screens a keypad with ± sits above the Check button
  instead of the system keyboard. The question keeps its format in module tests, Review and Mistakes; Extra
  practice and the lectures' quick checks stay multiple choice (`src/lib/answer.ts`, `NumberAnswer` in
  `src/components/QuestionCard.tsx`).
- **Extra practice (Practice 2)** — opens when Practice 1 ends with two or more mistakes (or out of hearts):
  6 new, gentler questions on the same ideas and traps. Passing it also passes the lesson.
- **Hint** — before answering, `H` or the Hint button shows the first step of the solution, with a link that
  opens the lecture section teaching it on top of the session.
- **Sandboxes** — interactive figures inside lectures, in place of a static diagram: chips pick a case, the
  figure is large and draggable (mouse or finger), sliders sit below, the live numbers and formula on the left and
  2–3 goals on the right that tick themselves off once they have held for half a second, so sweeping a slider past
  the answer does not count (no hearts, nothing locked). Narrow screens get a figure of their own shape. Each sandbox
  is its own chunk (`src/sandboxes/`, shared parts in `kit.tsx`); a lecture uses one with
  `{ kind: 'sandbox', type, preset?, caption }`, and the type and preset are checked by TypeScript. There are 15:
  - school maths: the parabola with its roots, vertex and discriminant (sm-02); the unit circle unrolled into the
    sine wave (sm-05);
  - linear algebra: the matrix as a map of the plane (la-03, la-04, la-07); projection onto a line (la-09); PCA by
    turning a direction through a cloud with the example's covariance matrix (la-12);
  - calculus: the secant turning into the tangent (ca-02); Taylor polynomials and where they agree (ca-03);
    left, midpoint and right Riemann sums (ca-04);
  - optimisation: gradient descent on a narrow bowl with the learning rate and momentum (op-02, op-03);
  - probability: Bayes counted on 1,000 people (pr-02); areas under the normal curve (pr-03b); the central limit
    theorem by simulation (pr-06);
  - statistics: confidence intervals drawn forty at a time (st-03); the p-value as a tail area against α (st-04);
    least squares with every residual drawn as a square (st-05).
- **Go deeper** — lectures on the hardest topics end with one or two free outside resources (3Blue1Brown,
  MIT OpenCourseWare, Paul's Online Math Notes, StatLect and others) for when one short lecture is not enough.
- **Feedback drawer** — after every answer: the step-by-step first-principles breakdown and, if you were wrong,
  an explanation of why the option you picked is a trap.
- **Tap a term** — in lectures, practice, Mistakes and Review, terms such as *prime number*, *eigenvalue* or
  *p-value* have a dashed underline; tapping one opens a short definition with an example and the lesson that
  explains it. Only the first time a term appears on a screen is underlined, a lesson leaves plain the terms it
  teaches itself, and answer options and module tests have no definitions. The glossary is in
  `src/data/glossary.ts`; terms are found in the text automatically, so lessons need no mark-up.
- **Module Test** — 8 mixed questions from the whole module, unlocked after every lesson is passed.
- **Unlock (testing mode)** — for testers, not learners: open the course once with `#tester` at the end of the
  address (`…/math-for-ds-prep/#tester`) and that browser shows an Unlock button on every locked lesson and module
  test. It opens the lesson, with its practice and extra practice, without passing what comes before it.
  Settings → Testing (shown only in testing mode) locks them again or turns the mode off, which also locks them.
  The mode and the unlocks are per browser and kept apart from progress (not exported or synced). A lesson once
  started (lecture read) stays open on every device signed in to the profile, though, since its progress comes
  along. To remove the feature, set `TESTER_UNLOCK = false` in `src/tester.ts`, or delete that file and the lines
  marked `TESTER`.
- **Mistakes** — every missed question is queued. It leaves the queue after two correct answers in a row.
  A module card shows two numbers: steps done on its path (lessons and the module test, e.g. 12/13) and, while
  there are any, its missed questions to re-solve, with a button for that module's own queue.
- **Review** — 15 mixed questions from the lessons passed so far, spread evenly over them; a lesson joins the
  pool as soon as it is passed. No hearts, instant feedback; missed questions go to Mistakes.
- **Daily streak** — a day counts when any practice session is finished on it (lesson, module test, Mistakes,
  Review). The flame in the header is an outline while today is still to do and lights up once it is done; it
  opens the streak panel: the last seven days, a month calendar of practiced days, the longest streak and the
  number of days practiced. The first session of a day ends with a streak screen before its result. Skipping a
  whole day ends the streak (`src/lib/streak.ts`, `src/components/Streak.tsx`).
- **Calculator and scratchpad** — in lectures and every kind of practice (`C` / `N` or the header buttons, `Esc`
  closes). The calculator takes typed expressions (`sqrt(0.25/100)`, `C(5,2)*0.5^5`, `2π`, `5!`, `ans`) with a
  keypad that fits on screen without scrolling (two rows of functions above a 5 × 5 pad; `inv` gives sin⁻¹, cos⁻¹, tan⁻¹, 10ˣ and ° for degrees, as in `cos(30°)`) and a history; the scratchpad gives every question its own grid sheet (pen, eraser, undo, earlier sheets
  of the session). On a wide screen they dock on the right; on phones they open as a bottom sheet with two heights.
- **Run Python in the lecture** — every Python example in the Programming lectures has Run and Edit buttons:
  change a number, run it again (`Ctrl`/`⌘` + `Enter`), Reset restores the original. Python runs in the browser
  with [Pyodide](https://pyodide.org), loaded from the jsDelivr CDN on the first run only (about 10 MB; NumPy is
  fetched the first time a program imports it), in a worker that stops a program after 10 seconds. The worker
  starts from a `data:` address, so the browser gives it an origin of its own: a program, even one pasted from
  elsewhere, cannot read the site's storage (the sign-in, the progress), and the page checks every message it
  sends back. A browser that cannot start such a worker runs it with the site's origin, as before, and the worker
  takes the storage APIs away from itself first. Questions have no Run button: running the code would give the
  answer away. `npm run verify` checks that every lecture Python block runs on its own and prints its stated
  output (`src/lib/python.ts`, `src/lib/python.worker.js`, `src/components/RunnableCode.tsx`).
- Numeric questions are parametric: every attempt brings new numbers (same idea, same traps).
- Every answer key is re-computed by `npm run verify` — for parametric questions, on 300 generated variants each.
- Dark mode by default, light mode toggle. Keyboard: `1`–`5` select, `Enter` check / continue (on a focused
  button, Enter presses that button), `←` `→` in lectures; dialogs keep the focus inside and close with `Escape`.
  White text sits on darker fills (`--c-*-fill` in `src/index.css`) with at least 4.5:1 contrast in both themes;
  the bright green, blue and red stay for ticks, bars, icons and borders.
- **Start / Continue** — the first card on the home screen: "Start here" with the first lesson for a newcomer,
  then "Continue" with the lesson in progress (its lecture at the section left, its practice or extra practice),
  or the next lesson or module test after it (`src/lib/nextStep.ts`). Where the learner left off is kept per
  device (`src/lib/place.ts`, localStorage, not synced): the lesson, the lecture section and the quick checks
  answered. Opening that lecture from its module, before it is read, also continues there.
- **The address follows the learner** (`src/lib/route.ts`): `#/lecture/la-03/4` (section 4), `#/practice/la-03`,
  `#/extra/la-03`, `#/test/linalg`, `#/mistakes`, `#/mistakes/linalg`, `#/review`. A reload comes back to the same
  place: a lecture at the same section, with its quick checks still answered (`src/lib/place.ts`);
  a practice, test, Mistakes or Review session starts again with new questions. The browser's Back button returns
  to the course, like Close. An address cannot open a lesson that is still locked (`src/lib/access.ts`, the same
  rules as the dashboard) or skip a quick check of a lecture not yet read; then it leads home, or to the first
  unanswered check.
- **Export and import** (Settings) — the progress as a JSON file, to keep as a backup or to move to another
  browser. An imported file is checked field by field before it replaces anything (`src/lib/progressCheck.ts`):
  a damaged file, one that is not a progress export, one from a newer version of the course or one over 1 MB is
  refused with the reason, and the progress stays as it was. Before replacing, the learner sees what the file
  holds (lessons, lectures, mistakes, days) and, when signed in, which profile changes with it. The profile copy
  of the progress is read with the same checks; a damaged entry in it is left out rather than the whole copy.
- **Loaded module by module** — the first visit downloads the app and the course map (`src/data/course.ts`:
  every lesson's title, reading time, number of sections and question ids, generated into `src/data/catalog.ts`),
  not the lectures and questions. Those sit in one file per module and are fetched when the learner opens
  something from it (`src/data/content.ts`); Mistakes and Review fetch the modules their questions come from. The
  module of the learner's next step is fetched in the background right after the home screen appears, so it
  opens at once. While a module is on its way the page stays and a thin bar runs along the top; if it does not
  arrive (no connection, or the course was updated while the page was open), a screen offers to try again.
- Add `#all` to the address to proofread every lecture and question on one page (it loads the whole course).
- **Support** — a link to the author's Monobank jar in Settings, at the foot of the home screen and after a passed
  module test; never inside a lesson, no pop-ups. The address is `SUPPORT_URL` in `src/components/Support.tsx`
  and is repeated in `.github/FUNDING.yml` (GitHub's Sponsor button): change both together.
- **Sign in with Google (optional)** — keeps the progress in the learner's profile as well as in the browser, so
  it follows them to other devices. Settings → Account; the header shows their picture. Without signing in
  nothing changes. What is stored is listed on the Privacy page (`public/privacy.html`).

## Sign-in and sync (Firebase)

Sign-in uses Firebase Authentication (Google) and keeps one Cloud Firestore document per learner,
`progress/{uid}` = `{ json, schema, epoch, updatedAt }`. The config is `FIREBASE_CONFIG` in `src/firebase.config.ts`
(public by design; `null` hides sign-in). The rules are in `firestore.rules`: paste them in the Firebase console
(Firestore Database → Rules → Publish) whenever they change. New sites need their domain added under
Authentication → Settings → Authorized domains.

- The Firebase code (`src/lib/cloud.ts`) is a separate chunk, fetched only when Settings opens or a learner who
  signed in before comes back (`src/lib/account.ts`), so the course stays as light for everyone else.
- The sync itself is `src/lib/sync.ts`, apart from Firebase; `cloud.ts` runs it with Firestore and the progress
  store. Every sync is one Firestore transaction: read the profile copy, decide, write. The browser stays the
  working copy and works offline. A change is saved 1.5 s later (and again when the connection returns), merged by
  `mergeProgress` (`src/lib/mergeProgress.ts`) with whatever another device saved meanwhile, so two devices used at
  the same time both keep their work. When the page opens, comes back into view or gets the focus, and every minute
  while it is in view, the profile copy is fetched and taken (merged, if this browser has unsaved changes); with
  nothing to save, that is a plain read, not a transaction.
- A mistake cleared in Review is remembered with its time (`mistakesCleared`), so an older copy of it on another
  device or in the profile does not reopen it; a new miss does.
- A reset or an import replaces the profile copy as a whole and raises its `epoch`; other devices then take the new
  copy as it is, without merging their old progress back in.
- The browser remembers whose progress it holds (`src/lib/syncFlag.ts`). On a shared browser, when another account
  signs in, the progress here is put aside for its owner (it comes back when they sign in here again) and the new
  account starts from its own. A guest's progress (never signed in) goes into the first account that signs in.
- The theme stays per device; tester unlocks are not synced. Signing out keeps the progress in the browser.
  "Delete the copy in your profile" removes the Firestore document and signs out; another device signed in to
  the same profile notices the copy is gone at its next sync and signs out too, instead of saving it again.
- `npm run test:sync` (part of `npm run verify`) runs these rules with an in-memory document and several
  clients (`scripts/sync-test.mjs`): parallel lessons, a fetch with nothing to save, a change during a save, account switch, a guest's
  progress, a mistake fixed offline, deletion from a second device, a reset, and the older bookkeeping.
  `npm run test:state` (also part of `npm run verify`, `scripts/state-test.mjs`) covers the addresses, the next
  step on the home screen, the course map and loading module by module, testing mode, the check of imported
  files, typed answers ("1/2", "1e2", "2.5", "−3", pasted digit groups) and the Python worker's text.
- **Checks before merging** — `.github/workflows/checks.yml` runs `npm run verify` with real NumPy and the build
  on every pull request (and by hand from the Actions tab). It only reads the code; the deploy workflow on `main`
  publishes the site.

## Run it locally

Requires Node 22.18 or newer (Node 24 recommended).

```bash
npm install
npm run dev
```

Other commands:

```bash
npm run verify   # re-computes all answer keys and checks the question bank
npm run catalog  # rewrite the course map after adding or changing a lesson (npm run dev does it on start)
npm run build    # type-check and build into dist/
npm run preview  # serve the built version
```

## How to add a lesson

A lesson is one file in `src/data/lessons/<module>/` that holds the lecture and its questions together.
Add it to the module's `index.ts`; the module's `planned` list in `src/data/modules.ts` is only used while a
module has no lessons yet. Then run `npm run catalog` (or restart `npm run dev`): it rewrites the course map
`src/data/catalog.ts`, which the home screen is drawn from. Commit that file with the lesson; `npm run verify`
fails while it is out of date. A new module also needs a line in `src/data/content.ts` and in
`src/data/questions.ts`.

```ts
import { defineLesson, r } from '../define.ts';

export default defineLesson({
  id: 'la-08',                        // unique; question ids start with it
  moduleId: 'linalg',
  title: 'Orthogonality',
  blurb: 'Projections and orthonormal bases',
  minutes: 7,                         // planned reading time, 5–8
  lecture: [
    {
      title: 'Section title',                 // plain text: no $…$ in section, box or example titles
      covers: ['1', '3', 'x1'],              // the questions this section teaches: la-08-1, la-08-3, la-08-x1
      blocks: [
        { kind: 'text', text: r`Paragraphs. An empty line starts a new one; "• " starts a bullet.` },
        { kind: 'formula', tex: r`\mathbf{u}\cdot\mathbf{v} = 0`, caption: 'optional' },
        { kind: 'box', variant: 'definition', title: 'Orthogonal', text: r`…` },   // definition | theorem | tip | pitfall
        { kind: 'example', title: 'A worked example', prompt: r`…`, steps: [r`…`, r`…`] },
        { kind: 'diagram', type: 'vectorAdd', caption: r`…` },                    // a figure from src/components/Diagram.tsx
        {
          kind: 'quiz', id: 'la-08-q1',                                          // quick check: 3–4 options
          prompt: r`A quick question`,
          options: [{ id: 'a', label: r`…`, value: 1 }, { id: 'b', label: r`…`, value: 2, trapExplanation: r`…` }, /* … */],
          correctOptionId: 'a',
          explanation: r`Shown after any answer`,
        },
      ],
    },
    // at least 3 sections and 2 quick checks; the last section is usually a summary
  ],
  questions: [ /* Practice 1, see below */ ],
  extra,      // Extra practice, kept in 08-orthogonality.extra.ts: ids la-08-x1…, difficulty 1–2 only
  deeper: [   // optional "Go deeper" links at the end of the lecture, for hard topics only
    { title: 'Orthogonal projections', source: 'MIT OCW 18.06', url: 'https://ocw.mit.edu/…' },
  ],
});
```

**Every question is taught in the lecture.** Each question (Practice 1 and Extra) is listed in the `covers` of
exactly one section, and that section must show the move the question asks for: a worked `example`, a `quiz`
quick check, or a `code` block with its `output`. A learner should never meet a question type for the first
time in practice. The link also drives the Hint: under the first step of the solution, "See it in the
lecture" opens that section on top of the session. A section without questions (an introduction, the summary)
simply has no `covers`. Introduce every term before its first use; if a lesson needs a fact from a later one,
explain it on the spot in a `definition` box.

### Questions

```ts
{
  id: 'la-08-1',                      // lesson id + number
  difficulty: 2,                      // 1 = intuition, 2 = core mechanics, 3 = exam level
  promptText: r`Let $\mathbf{u} = (1, 2)$ …`,
  // optional extras:
  // mathFormula: r`\begin{pmatrix} 1 & 2 \\ 3 & 4 \end{pmatrix}`,   // large centred formula
  // codeSnippet: `INPUT: N\n  S = 0\n…`,                             // pseudocode block
  // svgDiagramType: 'eigen',                                         // a figure from src/components/Diagram.tsx
  options: [
    { id: 'a', label: r`$(3, -6)$`, value: [3, -6] },                 // the correct one has no trapExplanation
    { id: 'b', label: r`$(5, 2)$`, value: [5, 2], trapExplanation: r`Why this wrong answer is tempting…` },
    // 4 or 5 options in total
  ],
  correctOptionId: 'a',
  stepByStepSolution: [r`Step 1…`, r`Step 2…`, r`Step 3…`],  // at least 3 steps; the Hint shows the first
  keyConceptTag: 'Vector operations are componentwise',
  // hint: r`…`,                       // only when the first step already gives the answer away
  // typed: true,                      // the learner types the answer, see below
}
```

The Hint shows the first solution step, so write that step as the first move ("Expand the bracket…"), not
the result. When it cannot avoid stating the answer, give the question its own `hint`; `npm run verify` fails
if the first step contains the key while naming no other option. Templates may return `hint` from `generate`.

Rules of the format:

- Write maths between dollar signs: `$x^2$`. It is rendered with KaTeX. Use the `r` tag (`String.raw`)
  so that backslashes do not need escaping. Never write `${` — it starts a template substitution.
- `<i>word</i>` emphasises a word in bold (it may contain maths).
- A new term that learners may not know belongs in `src/data/glossary.ts`, with the lesson that teaches it in
  `taught`. A word that means something else in another module gets its form under `formsIn` for its own module.
- `value` is the option as a number or a list of numbers (a vector, or a matrix read row by row). The app does
  not show it; it exists so that the checker can confirm the key.
- Every lesson needs at least 5 Practice 1 questions with at least one of each difficulty, at least 5 Extra
  practice questions (difficulty 1–2) and at least 2 quick checks in the lecture.
- The order of options does not matter — the app shuffles them.
- `typed: true` makes the learner type the answer. Use it only on a level 2–3 Practice 1 question whose key is a
  whole number in every variant, labelled as just that number, with a numeric `value` on every option, and at
  most twice per lesson. The prompt must say what number to give ("At which $x$ is the minimum reached?"), since
  no options show it. `npm run verify` checks all of this.

Then add an independent computation of the answer — for every question and every quick check — to `checks`
in `scripts/verify.mjs`
(helpers for determinants, inverses, rank, eigenvalues and solving systems are at the top):

```js
'la-08-1': () => solve([[1, 1], [2, -1]], [1, 8]),
```

It may also return `{ id: 'b' }` when it decides which option is right without numeric values.
Run `npm run verify`. It fails if a key is wrong, if a distractor equals the answer, if a wrong option has no
trap explanation, if a lecture uses an unknown diagram, if a `$` is unbalanced, if a formula anywhere (questions
and lectures, including example steps) does not render, if a question is not covered by a lecture section with
an example, or if the Hint would give the answer away.
The deployment runs the same check, so a broken question cannot be published.

### Parametric questions (fresh numbers on every attempt)

A numeric question can be written as a template: `generate` draws random values from a seeded source and
returns the prompt, options, traps and solution built from them. Every practice session, module test and review
draws new numbers; Mistakes first shows the exact numbers that were missed (the seed is stored), then
fresh ones. All modules with content use templates (`NN-name.practice.ts`, `NN-name.extra.ts`). Calculus answers are re-checked
numerically from the function itself (finite differences, Simpson's rule, limits evaluated near the point),
probability answers by enumerating the sample space or integrating the density, statistics answers by
maximising the log-likelihood numerically, solving the normal equations or deriving z from the normal CDF,
optimization answers by running gradient descent, momentum and constrained searches numerically.
Programming questions show Python in `codeSnippet` and their options are printed output in `<c>…</c>`:
`npm run verify` runs every snippet with `python3` (all of them in one interpreter) and compares what it prints
with the key, including lecture `code` blocks that state an `output`. NumPy questions are re-checked by a small
re-implementation of the relevant semantics (shapes, axes, broadcasting, printing), so the check runs without
NumPy. When `python3` has NumPy, their code is also run for real: "what does it print" questions must print the
key, and seeded simulations ("About what number does this code print?") must print a number nearest the key.
The deployment installs NumPy and sets `REQUIRE_NUMPY=1`, so it fails if NumPy is missing. In
logic and proofs the variation comes from pools of statements, sets and functions rather than only from numbers.

```ts
{
  id: 'la-04-1',
  difficulty: 1,
  keyConceptTag: '2×2 determinant',
  correctOptionId: 'a',                     // fixed across variants
  generate: (g) => {
    // g.int, g.nonzero, g.pick; g.until(draw, ok) redraws until the constraints hold
    const A = g.until(() => mat(g, 2, 2, -3, 6), ([[a, b], [c, d]]) => allDistinct([a * d - b * c, a * d + b * c, a + d]));
    return {
      params: { A },                        // handed to the independent check in verify.mjs
      promptText: r`Compute $\det${pm(A)}$.`,
      options: [
        { id: 'a', label: r`$${det2(A)}$`, value: det2(A) },
        { id: 'b', label: r`$${A[0][0] * A[1][1] + A[0][1] * A[1][0]}$`, value: …, trapExplanation: r`…adds the two products…` },
        // …
      ],
      stepByStepSolution: [r`…with the drawn numbers…`, …],
    };
  },
}
```

Formatting and exact integer helpers (`pm`, `vec`, `lin`, `system`, `frac`, `paren`, `det2`, `mm`, …) are in
`src/data/lessons/gen.ts`. Inside `${…}` use the `r` tag for nested template strings too, otherwise `\cdot`
loses its backslash (the checker reports such text). The check in `scripts/verify.mjs` receives the params:

```js
'la-04-1': ({ A }) => det(A),
```

`npm run verify` generates every template with 300 seeds and checks each variant: structure, unique options,
renderable formulas and the recomputed key. On the `#all` page, "New numbers" draws another set of variants.
Conceptual questions (which proof technique, which statement is true) stay fixed.

### Splitting a lesson or moving questions

Progress is stored by lesson and question id, so ids that already shipped must not change meaning. When a
question moves to another lesson, give it a new id and add `old → new` to `RENAMED_QUESTIONS` in
`src/data/renamed.ts`; saved mistakes then follow it, and the old id must not be reused. When a lesson is split,
add `original → second half` to `SPLIT_LESSONS`, so a learner who passed the original also gets the new half.
`src/store/useProgress.ts` applies the maps once, to saved progress older than store version 4 and to
exported files older than `PROGRESS_SCHEMA` 4. For a later split, raise both numbers and apply only the new
pairs to older data: re-running the old pairs would hand a learner who passed the first half of an earlier split
its second half too. `npm run verify` checks that both maps point at real lessons and questions.
