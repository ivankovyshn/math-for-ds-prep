import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { ModuleId, Question } from './types.ts';
import { MODULE_BY_ID, PRACTICE_MAX_MISTAKES, testKey, lessonKey } from './data/modules.ts';
import { LESSONS, LESSON_BY_ID, lessonsOf } from './data/course.ts';
import { lessonContent, loadLessons, loadModule } from './data/content.ts';
import { buildExtraSession, buildLessonSession, buildMistakes, buildMixedReview, buildModuleTest } from './lib/session.ts';
import { useProgress } from './store/useProgress.ts';
import { Dashboard } from './views/Dashboard.tsx';
import { Lecture } from './views/Lecture.tsx';
import { Quiz } from './views/Quiz.tsx';
import { LoadFailed, LoadingBar, LoadingScreen } from './components/Loading.tsx';
import { lessonAccess, testAccess } from './lib/access.ts';
import { nextStep } from './lib/nextStep.ts';
import { parseRoute, routeUrl, type Route } from './lib/route.ts';
import { notePlace, readPlace } from './lib/place.ts';
import { takeTesterAddress, testerOpenNow } from './tester.ts'; // TESTER

/** The author's page holds every module, so it is loaded only when #all is opened. */
const QuestionBrowser = lazy(() => import('./views/QuestionBrowser.tsx').then((m) => ({ default: m.QuestionBrowser })));

/** `run` changes on every (re)start so that the view remounts with fresh state. */
type View =
  | { name: 'home' }
  /** `resume`: back at this lecture after a reload or Back, so its quick checks keep their answers. */
  | { name: 'lecture'; lessonId: string; section: number; resume: boolean; run: number }
  | { name: 'practice'; lessonId: string; questions: Question[]; run: number }
  | { name: 'extra'; lessonId: string; questions: Question[]; run: number }
  | { name: 'test'; moduleId: ModuleId; questions: Question[]; run: number }
  | { name: 'mistakes'; questions: Question[]; moduleId?: ModuleId; run: number }
  | { name: 'review'; questions: Question[]; run: number }
  /** The course was opened at the address of a lesson: its module is on the way. */
  | { name: 'loading' }
  /** A module did not load; `retry` takes the same step again. */
  | { name: 'failed'; retry: () => void };

/**
 * A step to another view. Lectures and questions are loaded module by module (data/content.ts), so every view but
 * home is made after a wait; null means there is nothing to show (no mistakes, a locked lesson).
 */
type Make = () => Promise<View | null>;

const lessonNumber = (lessonId: string) => lessonsOf(LESSON_BY_ID[lessonId].moduleId).findIndex((l) => l.id === lessonId) + 1;

const HOME: View = { name: 'home' };
const LOADING: View = { name: 'loading' };
async function lectureView(lessonId: string, section = 0, resume = false): Promise<View> {
  await loadLessons([lessonId]);
  return { name: 'lecture', lessonId, section, resume, run: Date.now() };
}
const practiceView = async (lessonId: string): Promise<View> => ({ name: 'practice', lessonId, questions: await buildLessonSession(lessonId), run: Date.now() });
const extraView = async (lessonId: string): Promise<View> => ({ name: 'extra', lessonId, questions: await buildExtraSession(lessonId), run: Date.now() });
const testView = async (moduleId: ModuleId): Promise<View> => ({ name: 'test', moduleId, questions: await buildModuleTest(moduleId), run: Date.now() });
/** The oldest mistakes of the whole course, or of one module (from that module's card); null if there are none. */
async function mistakesView(moduleId?: ModuleId): Promise<View | null> {
  const questions = await buildMistakes(useProgress.getState().mistakes, moduleId);
  return questions.length ? { name: 'mistakes', questions, moduleId, run: Date.now() } : null;
}
/** Mixed questions from the lessons passed so far; null before the first one is passed. */
async function reviewView(): Promise<View | null> {
  const completed = useProgress.getState().completedNodes;
  const questions = await buildMixedReview(LESSONS.filter((l) => completed[lessonKey(l.id)]).map((l) => l.id));
  return questions.length ? { name: 'review', questions, run: Date.now() } : null;
}

/** The address of a view. A session's questions are not in it: after a reload the same kind of session starts again. */
function routeOf(v: View): Route {
  switch (v.name) {
    case 'home':
    case 'review':
      return { name: v.name };
    case 'lecture':
      return { name: 'lecture', lessonId: v.lessonId, section: v.section };
    case 'practice':
    case 'extra':
      return { name: v.name, lessonId: v.lessonId };
    case 'test':
      return { name: 'test', moduleId: v.moduleId };
    case 'mistakes':
      return { name: 'mistakes', moduleId: v.moduleId };
    case 'loading':
    case 'failed':
      return { name: 'home' }; // these two have no address of their own
  }
}

/** The view an address leads to, if it is open: an address can name a lesson that is still locked. */
async function viewOfRoute(r: Route): Promise<View | null> {
  const p = useProgress.getState();
  switch (r.name) {
    case 'home':
      return HOME;
    case 'lecture':
      return lessonAccess(r.lessonId, p, testerOpenNow).unlocked ? lectureView(r.lessonId, r.section, true) : null;
    case 'practice':
      return lessonAccess(r.lessonId, p, testerOpenNow).practice ? practiceView(r.lessonId) : null;
    case 'extra':
      return lessonAccess(r.lessonId, p, testerOpenNow).extraPractice ? extraView(r.lessonId) : null;
    case 'test':
      return testAccess(r.moduleId, p, testerOpenNow).unlocked ? testView(r.moduleId) : null;
    case 'mistakes':
      return mistakesView(r.moduleId);
    case 'review':
      return reviewView();
  }
}

/** Where the current address points; null if it names nothing in the course. The author's page (#all) sits over home. */
const routeOfAddress = (): Route | null => (window.location.hash === '#all' ? { name: 'home' } : parseRoute(window.location.hash));
const atHome = () => (routeOfAddress() ?? { name: 'home' }).name === 'home';
const goHomeAddress = () => history.replaceState(null, '', routeUrl({ name: 'home' }));

/** The first view: home at once; a lesson's address waits for its module (see `openAddress` in App). */
function startView(): View {
  takeTesterAddress(window.location.hash); // TESTER: #tester turns testing mode on, then leads home like any unknown address
  const route = routeOfAddress();
  if (route && route.name !== 'home') return LOADING;
  if (!route) goHomeAddress();
  return HOME;
}

/** Marks the history entries this page adds: the one behind each of them is the course's home. */
const OURS = { course: true };
const isOurs = (state: unknown) => !!(state as typeof OURS | null)?.course;

export default function App() {
  const [view, setView] = useState<View>(startView);
  /** A step is waiting for its module; the view on screen stays until it is ready. */
  const [busy, setBusy] = useState(false);
  /** Counts the steps taken, so that a step that finishes after a newer one was taken is dropped. */
  const turn = useRef(0);
  const theme = useProgress((s) => s.theme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0e1422' : '#f4f6fb');
  }, [theme]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  /** Takes a step: waits for its content, then lets `arrive` put the view on screen. A failed load offers to try again. */
  const take = (make: Make, arrive: (next: View | null) => void) => {
    const mine = ++turn.current;
    setBusy(true);
    make().then(
      (next) => {
        if (mine !== turn.current) return;
        setBusy(false);
        arrive(next);
      },
      (error) => {
        if (mine !== turn.current) return;
        console.warn('A part of the course did not load.', error);
        setBusy(false);
        setView({ name: 'failed', retry: () => take(make, arrive) });
      },
    );
  };

  /** Shows the view of the current address; home (with a home address) if it names nothing open. */
  const openAddress = () =>
    take(
      async () => {
        takeTesterAddress(window.location.hash); // TESTER
        const route = routeOfAddress();
        return route ? viewOfRoute(route) : null;
      },
      (next) => {
        if (!next) goHomeAddress();
        setView(next ?? HOME);
      },
    );

  // The address the course was opened at, then Back and Forward (and an address typed in), lead to their view.
  useEffect(() => {
    if (view.name === 'loading') openAddress();
    window.addEventListener('popstate', openAddress);
    return () => window.removeEventListener('popstate', openAddress);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // On the course map the module of the learner's next step is fetched in the background, so that it opens at once.
  useEffect(() => {
    if (view.name !== 'home' || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const timer = window.setTimeout(() => {
      const step = nextStep(useProgress.getState(), readPlace(), testerOpenNow);
      if (step) loadModule(step.kind === 'test' ? step.moduleId : LESSON_BY_ID[step.lessonId].moduleId).catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [view]);

  // Author's page with every lecture and question: add #all to the address.
  const [showAll, setShowAll] = useState(window.location.hash === '#all');
  useEffect(() => {
    const onHash = () => setShowAll(window.location.hash === '#all');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  if (showAll)
    return (
      <Suspense fallback={<LoadingScreen />}>
        <QuestionBrowser />
      </Suspense>
    );

  /** Back to the course. Its history entry is right behind (see `go`), so Close and the Back button agree. */
  const home = () => {
    turn.current++; // a step still waiting for its module is dropped
    setBusy(false);
    if (atHome()) setView(HOME);
    else if (isOurs(history.state)) history.back();
    else {
      goHomeAddress();
      setView(HOME);
    }
  };
  /** Shows a view with its address: a new history entry when it leaves home, so Back returns there; else in place. */
  const go = (make: Make) =>
    take(make, (next) => {
      if (!next) return home();
      const url = routeUrl(routeOf(next));
      if (atHome()) history.pushState(OURS, '', url);
      else history.replaceState(history.state, '', url);
      setView(next);
    });
  /** A lecture not read yet opens where the learner left it; a read one, from the start. */
  const openLecture = (lessonId: string) => {
    const place = readPlace();
    const resume = place?.lessonId === lessonId && !useProgress.getState().lecturesRead[lessonId];
    go(() => lectureView(lessonId, resume ? place.section : 0, resume));
  };
  const startPractice = (lessonId: string) => {
    notePlace(lessonId);
    go(() => practiceView(lessonId));
  };
  const startExtra = (lessonId: string) => {
    notePlace(lessonId);
    go(() => extraView(lessonId));
  };
  const startTest = (moduleId: ModuleId) => go(() => testView(moduleId));
  const startMistakes = (moduleId?: ModuleId) => go(() => mistakesView(moduleId));
  const startReview = () => go(reviewView);

  const page = () => {
    switch (view.name) {
      case 'home':
        return (
          <Dashboard
            onOpenLecture={openLecture}
            onStartPractice={startPractice}
            onStartExtra={startExtra}
            onStartTest={startTest}
            onStartMistakes={startMistakes}
            onStartReview={startReview}
          />
        );

      case 'lecture':
        return (
          <Lecture
            key={view.run}
            lesson={lessonContent(view.lessonId)}
            number={lessonNumber(view.lessonId)}
            section={view.section}
            resume={view.resume}
            onSection={(section) => history.replaceState(history.state, '', routeUrl({ name: 'lecture', lessonId: view.lessonId, section }))}
            onExit={home}
            onStartPractice={() => startPractice(view.lessonId)}
            onOpenLecture={openLecture}
          />
        );

      case 'practice': {
        const lesson = LESSON_BY_ID[view.lessonId];
        return (
          <Quiz
            key={view.run}
            title={`Lesson ${lessonNumber(lesson.id)} · ${lesson.title}`}
            questions={view.questions}
            mode="lesson"
            nodeKey={lessonKey(lesson.id)}
            onExit={home}
            onRetry={() => startPractice(lesson.id)}
            onOpenLecture={() => openLecture(lesson.id)}
            maxMistakes={PRACTICE_MAX_MISTAKES}
            onUnlockExtra={() => useProgress.getState().unlockExtra(lesson.id)}
            onStartExtra={() => startExtra(lesson.id)}
          />
        );
      }

      case 'extra': {
        const lesson = LESSON_BY_ID[view.lessonId];
        return (
          <Quiz
            key={view.run}
            title={`Lesson ${lessonNumber(lesson.id)} · Extra practice`}
            questions={view.questions}
            mode="lesson"
            nodeKey={lessonKey(lesson.id)}
            onExit={home}
            onRetry={() => startExtra(lesson.id)}
            onOpenLecture={() => openLecture(lesson.id)}
          />
        );
      }

      case 'test':
        return (
          <Quiz
            key={view.run}
            title={`${MODULE_BY_ID[view.moduleId].title} · Module Test`}
            questions={view.questions}
            mode="lesson"
            nodeKey={testKey(view.moduleId)}
            onExit={home}
            onRetry={() => startTest(view.moduleId)}
            askSupport
            terms={false}
          />
        );

      case 'mistakes':
        return <Quiz key={view.run} title={view.moduleId ? `Mistakes · ${MODULE_BY_ID[view.moduleId].title}` : 'Mistakes'} questions={view.questions} mode="mistakes" onExit={home} onRetry={() => startMistakes(view.moduleId)} />;

      case 'review':
        return <Quiz key={view.run} title="Review" questions={view.questions} mode="review" onExit={home} onRetry={startReview} />;

      case 'loading':
        return <LoadingScreen />;

      case 'failed':
        return <LoadFailed onRetry={view.retry} onHome={home} />;
    }
  };

  return (
    <>
      {busy && view.name !== 'loading' && <LoadingBar />}
      {page()}
    </>
  );
}
