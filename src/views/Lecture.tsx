import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowLeft, ArrowRight, ArrowUp, BookOpen, CheckCircle2, Clock, Compass, ExternalLink, HelpCircle, Lightbulb, PenLine, Sparkles, Target, X, XCircle } from 'lucide-react';
import type { DeeperLink, LectureBlock, Lesson } from '../types.ts';
import { MODULE_BY_ID } from '../data/modules.ts';
import { PREREQS } from '../data/prereqs.ts';
import { LESSON_BY_ID } from '../data/questions.ts';
import { useProgress } from '../store/useProgress.ts';
import { Diagram } from '../components/Diagram.tsx';
import { Sandbox } from '../sandboxes/index.tsx';
import { CodeWithOutput, isPseudo } from '../components/Pseudocode.tsx';
import { RunnableCode } from '../components/RunnableCode.tsx';
import { OptionList } from '../components/QuestionCard.tsx';
import { shuffle } from '../lib/session.ts';
import { Inline, RichText, Tex } from '../components/RichText.tsx';
import { Button, IconButton, Kbd, ProgressBar } from '../components/ui.tsx';
import { isToolsEvent, ToolButtons, ToolsPanel } from '../components/Tools.tsx';
import { GlossaryScope } from '../components/Glossary.tsx';
import { enterOnControl } from '../lib/keys.ts';

interface Props {
  lesson: Lesson;
  /** Number of the lesson inside its module, for the header. */
  number: number;
  /** The section to start at (from the address, after a reload). */
  section?: number;
  /** Back at this lecture after a reload or Back: the quick checks answered in this tab keep their answers. */
  resume?: boolean;
  /** Called with the section shown, to keep it in the address. */
  onSection?: (section: number) => void;
  onExit: () => void;
  onStartPractice: () => void;
  /** Opens another lesson's lecture (used for the Module 0 refresher links). */
  onOpenLecture?: (lessonId: string) => void;
}

/** The quick checks answered in the lecture open in this tab, so that a reload keeps them (sessionStorage). */
const CHECKS_KEY = 'mathds-lecture-checks';

/** The answers kept for this lesson's quick checks: only checks it has, with options they have. */
function keptPicks(lesson: Lesson): Record<string, string> {
  try {
    const kept = JSON.parse(sessionStorage.getItem(CHECKS_KEY) ?? 'null') as { lessonId?: string; picks?: Record<string, unknown> } | null;
    if (kept?.lessonId !== lesson.id || !kept.picks) return {};
    const picks: Record<string, string> = {};
    for (const b of lesson.lecture.flatMap((s) => s.blocks)) {
      if (b.kind !== 'quiz') continue;
      const pick = kept.picks[b.id];
      if (b.options.some((o) => o.id === pick)) picks[b.id] = pick as string;
    }
    return picks;
  } catch {
    return {};
  }
}

/**
 * The lecture of a lesson, shown one section at a time.
 * Reaching the last section, with its quick checks answered, marks the lecture as read, which unlocks the practice.
 */
export function Lecture({ lesson, number, section: startAt = 0, resume = false, onSection, onExit, onStartPractice, onOpenLecture }: Props) {
  const sections = lesson.lecture;
  // Quick checks answered in this visit: quiz id -> picked option id.
  const [picks, setPicks] = useState<Record<string, string>>(() => (resume ? keptPicks(lesson) : {}));
  const [idx, setIdx] = useState(() => {
    const wanted = Math.min(Math.max(0, startAt), sections.length - 1);
    if (useProgress.getState().lecturesRead[lesson.id]) return wanted;
    // Not read yet: an address cannot skip a quick check, so it leads no further than the first one unanswered.
    const open = sections.findIndex((s) => s.blocks.some((b) => b.kind === 'quiz' && !picks[b.id]));
    return open === -1 ? wanted : Math.min(wanted, open);
  });
  const markLectureRead = useProgress((s) => s.markLectureRead);
  const section = sections[idx];
  const last = idx === sections.length - 1;
  const pending = section.blocks.filter((b) => b.kind === 'quiz' && !picks[b.id]).length;

  useEffect(() => {
    try {
      sessionStorage.setItem(CHECKS_KEY, JSON.stringify({ lessonId: lesson.id, picks }));
    } catch {
      // Storage full or blocked: a reload then asks the quick checks again.
    }
  }, [lesson.id, picks]);

  const reportSection = useRef(onSection);
  reportSection.current = onSection;
  useEffect(() => {
    reportSection.current?.(idx);
  }, [idx]);

  useEffect(() => {
    if (last && !pending) markLectureRead(lesson.id);
  }, [last, pending, lesson.id, markLectureRead]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [idx]);

  const next = () => {
    if (pending) return toQuickCheck();
    if (last) onStartPractice();
    else setIdx(idx + 1);
  };
  const back = () => setIdx(Math.max(0, idx - 1));
  /** Scrolls to the first quick check without an answer and puts the focus on its first option. */
  const toQuickCheck = () => {
    const box = document.querySelector<HTMLElement>('[data-quick-check]:not([data-answered])');
    box?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    box?.querySelector<HTMLElement>('[role="radio"]')?.focus({ preventScroll: true });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isToolsEvent(e) || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if (e.key === 'Enter' && enterOnControl(e)) return;
      if (e.key === 'ArrowRight' || e.key === 'Enter') next();
      else if (e.key === 'ArrowLeft') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="tools-shift flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 bg-bg/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 py-3">
          <IconButton label="Close lecture" className="!h-10 !w-10 shrink-0 !border-0 !bg-transparent" onClick={onExit}>
            <X size={24} />
          </IconButton>
          <ProgressBar value={(idx + 1) / sections.length} tone="accent" className="flex-1" />
          <span className="flex items-center gap-1 text-sm font-extrabold tabular-nums text-muted" title="Estimated reading time">
            <Clock size={16} /> {lesson.minutes} min
          </span>
          <ToolButtons />
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-36 pt-2">
        <div className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
          <BookOpen size={14} /> {MODULE_BY_ID[lesson.moduleId].title} · Lesson {number} · {idx + 1} / {sections.length}
        </div>
        {idx === 0 && <h1 className="mb-1 text-3xl font-extrabold leading-tight">{lesson.title}</h1>}
        {idx === 0 && onOpenLecture && PREREQS[lesson.id] && (
          <div className="mb-4 mt-2 flex flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed border-line px-3 py-2.5 text-sm">
            <span className="font-bold text-muted">Uses school maths:</span>
            {PREREQS[lesson.id].map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onOpenLecture(id)}
                className="flex items-center gap-1 rounded-lg bg-surface2 px-2 py-1 font-bold text-accent hover:brightness-110"
                title="Open this Module 0 lecture"
              >
                <BookOpen size={14} /> {LESSON_BY_ID[id].title}
              </button>
            ))}
          </div>
        )}
        {/* One section is one screen: a term is underlined where it first appears in it. */}
        <GlossaryScope moduleId={lesson.moduleId} lessonId={lesson.id}>
          <AnimatePresence mode="wait">
            <motion.article
              key={idx}
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.16 }}
              className="space-y-5"
            >
              <h2 className="text-2xl font-extrabold leading-tight text-accent">{section.title}</h2>
              {section.blocks.map((b, i) => (
                <LectureBlockView key={i} block={b} picked={b.kind === 'quiz' ? picks[b.id] : undefined} onPick={(id, option) => setPicks((p) => ({ ...p, [id]: option }))} />
              ))}
              {last && lesson.deeper && <DeeperLinks links={lesson.deeper} />}
              {last && !pending && (
                <div className="rounded-2xl border-2 border-primary bg-primary-soft px-4 py-3 text-[15px]">
                  <div className="flex items-center gap-2 font-extrabold text-primary">
                    <Sparkles size={18} /> Lecture complete
                  </div>
                  <p className="mt-1">Practice is unlocked: {lesson.questions.length} questions, 3 hearts. You can come back to this lecture at any time.</p>
                </div>
              )}
            </motion.article>
          </AnimatePresence>
        </GlossaryScope>
      </main>

      <div data-tools-bar className="tools-shift-fixed fixed inset-x-0 bottom-0 border-t-2 border-line bg-bg">
        <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button tone="neutral" onClick={back} disabled={idx === 0} aria-label="Previous section" className="!px-4">
            <ArrowLeft size={20} />
          </Button>
          <span className="hidden flex-1 items-center gap-1.5 text-xs text-muted sm:flex">
            {pending ? (
              <>
                <HelpCircle size={14} /> Answer the quick check{pending > 1 ? 's' : ''} to continue
              </>
            ) : (
              <>
                <Kbd>←</Kbd> <Kbd>→</Kbd> navigate
              </>
            )}
          </span>
          {/* While a quick check waits for an answer, the button says so on every screen and takes you to it. */}
          <Button tone={pending ? 'neutral' : last ? 'primary' : 'accent'} className="flex-1 sm:flex-none sm:w-60" onClick={next}>
            {pending ? (
              <>
                <ArrowUp size={18} /> Answer the check{pending > 1 ? 's' : ''}
              </>
            ) : last ? (
              <>
                <Target size={18} /> Start practice
              </>
            ) : (
              <>
                Next <ArrowRight size={18} />
              </>
            )}
          </Button>
        </div>
      </div>

      <ToolsPanel pageKey={`${lesson.id}-${idx}`} pageLabel={section.title} pin={section.title} />
    </div>
  );
}

/** "Go deeper": free outside resources for a topic that one short lecture cannot fully carry. */
export function DeeperLinks({ links }: { links: DeeperLink[] }) {
  return (
    <section className="rounded-2xl border-2 border-line px-4 py-3">
      <h3 className="mb-1 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-accent">
        <Compass size={15} className="shrink-0" /> Go deeper
      </h3>
      <p className="mb-2.5 text-[15px] leading-relaxed text-muted">
        This topic usually takes a few weeks of a university course. If something did not click, these free resources explain it at length, with more pictures and examples.
      </p>
      <ul className="space-y-2">
        {links.map((d) => (
          <li key={d.url}>
            <a href={d.url} target="_blank" rel="noopener noreferrer" className="group flex items-start gap-2 rounded-xl px-1 py-0.5">
              <ExternalLink size={16} className="mt-1 shrink-0 text-accent" />
              <span>
                <span className="font-bold text-accent group-hover:underline">{d.title}</span>
                <span className="block text-sm text-muted">{d.source}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

const boxStyles = {
  definition: { icon: PenLine, tone: 'border-accent bg-accent-soft', head: 'text-accent', label: 'Definition' },
  theorem: { icon: Lightbulb, tone: 'border-primary bg-primary-soft', head: 'text-primary', label: 'Key fact' },
  tip: { icon: Sparkles, tone: 'border-warn bg-surface', head: 'text-warn', label: 'Intuition' },
  pitfall: { icon: AlertTriangle, tone: 'border-danger bg-danger-soft', head: 'text-danger', label: 'Common trap' },
} as const;

/**
 * Renders one lecture block; also used by the author's page (#all).
 * A quiz block is controlled through `picked` / `onPick` when the lecture tracks it.
 */
export function LectureBlockView({ block, picked, onPick }: { block: LectureBlock; picked?: string; onPick?: (quizId: string, optionId: string) => void }) {
  switch (block.kind) {
    case 'text':
      return <RichText text={block.text} className="text-[17px] leading-relaxed" />;

    case 'formula':
      return (
        <figure className="rounded-2xl border-2 border-line bg-surface px-4 py-3">
          <div className="text-lg sm:text-xl">
            <Tex tex={block.tex} block />
          </div>
          {block.caption && (
            <figcaption className="mt-1 text-center text-sm text-muted">
              <Inline text={block.caption} />
            </figcaption>
          )}
        </figure>
      );

    case 'box': {
      const s = boxStyles[block.variant];
      const Icon = s.icon;
      return (
        <section className={`rounded-2xl border-l-4 px-4 py-3 ${s.tone}`}>
          <h3 className={`mb-1.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${s.head}`}>
            <Icon size={15} className="shrink-0" /> {s.label} · {block.title}
          </h3>
          <RichText text={block.text} className="leading-relaxed" />
        </section>
      );
    }

    case 'example':
      return <Example block={block} />;

    case 'diagram':
      return (
        <figure>
          <Diagram type={block.type} large />
          {block.caption && (
            <figcaption className="mt-2 text-center text-sm text-muted">
              <Inline text={block.caption} />
            </figcaption>
          )}
        </figure>
      );

    case 'sandbox':
      return (
        <figure>
          <Sandbox block={block} />
          {block.caption && (
            <figcaption className="mt-2 text-center text-sm text-muted">
              <Inline text={block.caption} />
            </figcaption>
          )}
        </figure>
      );

    case 'code':
      return (
        <figure>
          {isPseudo(block.code) ? <CodeWithOutput code={block.code} output={block.output} /> : <RunnableCode code={block.code} output={block.output} />}
          {block.caption && (
            <figcaption className="mt-2 text-center text-sm text-muted">
              <Inline text={block.caption} />
            </figcaption>
          )}
        </figure>
      );

    case 'quiz':
      return <QuickCheck block={block} picked={picked} onPick={onPick} />;
  }
}

/** Worked example: the solution is revealed one step at a time. */
function Example({ block }: { block: Extract<LectureBlock, { kind: 'example' }> }) {
  const [shown, setShown] = useState(0);
  const done = shown >= block.steps.length;
  return (
    <section className="rounded-2xl border-2 border-line bg-surface">
      <div className="px-4 pt-3">
        <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-accent">
          <PenLine size={15} /> Worked example · {block.title}
        </h3>
        <RichText text={block.prompt} className="leading-relaxed" />
      </div>
      <ol className="space-y-2.5 px-4 pt-3">
        {block.steps.slice(0, shown).map((step, i) => (
          <motion.li key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3 leading-relaxed">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-extrabold text-accent">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <Inline text={step} />
            </span>
          </motion.li>
        ))}
      </ol>
      <div className="flex gap-2 px-4 py-3">
        {!done ? (
          <>
            <button type="button" onClick={() => setShown(shown + 1)} className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-extrabold text-accent">
              {shown === 0 ? 'Show first step' : 'Next step'}
            </button>
            <button type="button" onClick={() => setShown(block.steps.length)} className="rounded-xl px-3 py-2 text-sm font-bold text-muted hover:text-fg">
              Show all
            </button>
          </>
        ) : (
          <span className="text-sm font-bold text-primary">Done: {block.steps.length} steps</span>
        )}
      </div>
    </section>
  );
}

/** Quick check: one multiple-choice question, no hearts, the explanation appears at once. */
function QuickCheck({ block, picked, onPick }: { block: Extract<LectureBlock, { kind: 'quiz' }>; picked?: string; onPick?: (quizId: string, optionId: string) => void }) {
  const [local, setLocal] = useState<string | undefined>(undefined);
  const choice = picked ?? local;
  const options = useMemo(() => shuffle(block.options), [block]);
  const correct = choice === block.correctOptionId;
  const pickedOption = block.options.find((o) => o.id === choice);
  const select = (id: string) => {
    if (choice) return;
    setLocal(id);
    onPick?.(block.id, id);
  };
  return (
    <section data-quick-check={block.id} data-answered={choice ? '' : undefined} className="scroll-mt-20 rounded-2xl border-2 border-dashed border-warn px-4 py-3">
      <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-warn">
        <HelpCircle size={15} /> Quick check
      </h3>
      <RichText text={block.prompt} className="mb-3 leading-relaxed" />
      <OptionList options={options} selectedId={choice ?? null} onSelect={select} revealCorrectId={choice ? block.correctOptionId : undefined} />
      {choice && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`mt-3 rounded-xl px-3 py-2 ${correct ? 'bg-primary-soft' : 'bg-danger-soft'}`}>
          <div className={`mb-1 flex items-center gap-1.5 font-extrabold ${correct ? 'text-primary' : 'text-danger'}`}>
            {correct ? <CheckCircle2 size={18} /> : <XCircle size={18} />} {correct ? 'Right' : 'Not quite'}
          </div>
          {!correct && pickedOption?.trapExplanation && <RichText text={pickedOption.trapExplanation} className="mb-1.5 leading-relaxed" />}
          <RichText text={block.explanation} className="leading-relaxed" />
        </motion.div>
      )}
    </section>
  );
}
