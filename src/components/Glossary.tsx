import { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { BookOpen, X } from 'lucide-react';
import type { ModuleId } from '../types.ts';
import type { GlossaryEntry } from '../data/glossary.ts';
import { findTerms } from '../lib/glossary.ts';
import { LESSON_BY_ID } from '../data/questions.ts';
import { MODULE_BY_ID } from '../data/modules.ts';
import { Inline } from './RichText.tsx';

/**
 * Tap-to-define terms. Inside a <GlossaryScope>, text rendered by <Inline> / <RichText> underlines the glossary
 * terms it contains; tapping one opens a short definition. Outside a scope (module tests, the author's pages,
 * answer options) text stays plain.
 */
interface Scope {
  moduleId: ModuleId;
  lessonId?: string;
}

const GlossaryContext = createContext<Scope | null>(null);

/** One screen of text: lecture section, question, feedback. Only the first time a term appears in it is underlined. */
export function GlossaryScope({ moduleId, lessonId, enabled = true, children }: Scope & { enabled?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const value = useMemo(() => (enabled ? { moduleId, lessonId } : null), [enabled, moduleId, lessonId]);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || !enabled) return;
    // Text inside the scope appears and disappears (revealed steps, hints, the next question), so the repeats are
    // marked again on every change. A repeat reads as plain text and cannot be focused or tapped.
    const mark = () => {
      const seen = new Set<string>();
      root.querySelectorAll<HTMLElement>('[data-term]').forEach((el) => {
        if (el.closest('[data-glossary-scope]') !== root) return; // a nested scope counts on its own
        const id = el.dataset.term!;
        const repeat = seen.has(id);
        seen.add(id);
        if (repeat && el.dataset.repeat === undefined) {
          el.dataset.repeat = '';
          el.tabIndex = -1;
          el.removeAttribute('role');
        } else if (!repeat && el.dataset.repeat !== undefined) {
          delete el.dataset.repeat;
          el.tabIndex = 0;
          el.setAttribute('role', 'button');
        }
      });
    };
    mark();
    const observer = new MutationObserver(mark);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [enabled]);

  return (
    <GlossaryContext.Provider value={value}>
      <div ref={ref} data-glossary-scope="" className="contents">
        {children}
      </div>
    </GlossaryContext.Provider>
  );
}

/** Text inside it is never underlined: answer options (a tap there picks the answer) and the definition itself. */
export function NoTerms({ children }: { children: ReactNode }) {
  return <GlossaryContext.Provider value={null}>{children}</GlossaryContext.Provider>;
}

/** Plain text (no maths, no code): glossary terms in it become tappable when a scope is active. */
export function TermText({ text }: { text: string }) {
  const scope = useContext(GlossaryContext);
  const pieces = useMemo(() => (scope ? findTerms(text, scope.moduleId, scope.lessonId) : null), [text, scope]);
  if (!pieces || pieces.every((p) => typeof p === 'string')) return <>{text}</>;
  return <>{pieces.map((p, i) => (typeof p === 'string' ? p : <Term key={i} text={p.text} entry={p.entry} />))}</>;
}

/** The one open definition: which term opened it and where it is on the page. */
const usePopover = create<{ key: string | null; open: (key: string) => void; close: () => void }>((set) => ({
  key: null,
  open: (key) => set({ key }),
  close: () => set({ key: null }),
}));

function Term({ text, entry }: { text: string; entry: GlossaryEntry }) {
  const key = useId();
  const ref = useRef<HTMLSpanElement>(null);
  const open = usePopover((s) => s.key === key);

  // A term that leaves the screen (next question, next section) takes its definition with it.
  useEffect(() => () => {
    if (usePopover.getState().key === key) usePopover.getState().close();
  }, [key]);

  const toggle = () => {
    if (ref.current?.dataset.repeat !== undefined) return;
    if (open) usePopover.getState().close();
    else usePopover.getState().open(key);
  };

  return (
    <>
      <span
        ref={ref}
        data-term={entry.id}
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="term"
        onClick={(e) => {
          if (ref.current?.dataset.repeat !== undefined) return;
          e.stopPropagation();
          toggle();
        }}
        onKeyDown={(e) => {
          if (ref.current?.dataset.repeat !== undefined) return;
          if (e.key === 'Enter' || e.key === ' ') {
            // Keep the page's own Enter (check the answer, next section) from firing as well.
            e.preventDefault();
            e.stopPropagation();
            toggle();
          }
        }}
      >
        {text}
      </span>
      {open && ref.current && createPortal(<Definition entry={entry} anchor={ref.current} />, document.body)}
    </>
  );
}

const GAP = 10;
const MARGIN = 8;

/** The definition card, fixed under the term (or above it when there is no room below), with an arrow to it. */
function Definition({ entry, anchor }: { entry: GlossaryEntry; anchor: HTMLElement }) {
  const card = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; arrow: number; above: boolean } | null>(null);
  const close = usePopover((s) => s.close);
  const taught = entry.taught?.map((id) => LESSON_BY_ID[id]).find(Boolean);

  useLayoutEffect(() => {
    const place = () => {
      if (!anchor.isConnected) return close();
      const el = card.current;
      if (!el) return;
      // A term that wraps onto two lines: point at its first line.
      const r = anchor.getClientRects()[0] ?? anchor.getBoundingClientRect();
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const mid = r.left + r.width / 2;
      const left = Math.min(Math.max(mid - w / 2, MARGIN), window.innerWidth - w - MARGIN);
      const above = r.bottom + GAP + h > window.innerHeight - MARGIN && r.top - GAP - h >= MARGIN;
      setPos({ left, top: above ? r.top - GAP - h : r.bottom + GAP, arrow: Math.min(Math.max(mid - left, 16), w - 16), above });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [anchor, close]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!card.current?.contains(t) && !anchor.contains(t)) close();
    };
    // Capture, so that Esc closes only the definition and not a sheet or dialog under it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      close();
      anchor.focus();
    };
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [anchor, close]);

  return (
    <div
      ref={card}
      role="dialog"
      aria-label={entry.term}
      className="fixed z-[60] w-[min(20rem,calc(100vw-1rem))] rounded-2xl border-2 border-line bg-surface px-4 py-3 text-left text-[15px] font-normal leading-relaxed text-fg shadow-[0_12px_32px_rgba(0,0,0,0.3)]"
      style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: 'hidden' }}
    >
      {pos && (
        <span
          aria-hidden
          className={`absolute h-3 w-3 rotate-45 border-line bg-surface ${pos.above ? '-bottom-[7px] border-b-2 border-r-2' : '-top-[7px] border-l-2 border-t-2'}`}
          style={{ left: pos.arrow - 6 }}
        />
      )}
      <NoTerms>
        <div className="flex items-start justify-between gap-3">
          <h3 className="pt-0.5 font-extrabold leading-snug">{entry.term}</h3>
          <button
            type="button"
            onClick={() => {
              close();
              anchor.focus();
            }}
            aria-label="Close"
            className="-mr-2 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface2 hover:text-fg"
          >
            <X size={18} />
          </button>
        </div>
        <p className="mt-0.5">
          <Inline text={entry.definition} />
        </p>
        {entry.example && (
          <p className="mt-2 border-t-2 border-line pt-2 text-sm text-muted">
            <Inline text={entry.example} />
          </p>
        )}
        {taught && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-muted">
            <BookOpen size={14} className="shrink-0" /> Explained in {MODULE_BY_ID[taught.moduleId].title} · {taught.title}
          </p>
        )}
      </NoTerms>
    </div>
  );
}
