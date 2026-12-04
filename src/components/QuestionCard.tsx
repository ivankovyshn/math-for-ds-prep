import type { Ref } from 'react';
import { motion } from 'framer-motion';
import { Check, Delete, X } from 'lucide-react';
import type { Question, QuestionOption } from '../types.ts';
import { cleanTyped } from '../lib/answer.ts';
import { Diagram } from './Diagram.tsx';
import { Pseudocode } from './Pseudocode.tsx';
import { Inline, RichText, Tex } from './RichText.tsx';
import { NoTerms } from './Glossary.tsx';

/** The problem statement: text, optional formula, diagram and pseudocode. */
export function QuestionBody({ question }: { question: Question }) {
  return (
    <div className="space-y-4">
      {question.codeSnippet && <Pseudocode code={question.codeSnippet} />}
      {question.svgDiagramType && <Diagram type={question.svgDiagramType} />}
      <RichText text={question.promptText} className="text-[17px] leading-relaxed sm:text-lg" />
      {question.mathFormula && (
        <div className="text-xl sm:text-2xl">
          <Tex tex={question.mathFormula} block />
        </div>
      )}
    </div>
  );
}

interface OptionListProps {
  options: QuestionOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** When set, the options are locked and the right / wrong ones are revealed. */
  revealCorrectId?: string;
  disabled?: boolean;
}

/** Chunky answer cards. Number keys 1–5 select them (handled by the parent view). */
export function OptionList({ options, selectedId, onSelect, revealCorrectId, disabled }: OptionListProps) {
  const revealed = revealCorrectId !== undefined;
  return (
    <div className="grid gap-2.5" role="radiogroup" aria-label="Answer options">
      {options.map((o, i) => {
        const selected = o.id === selectedId;
        const isCorrect = revealed && o.id === revealCorrectId;
        const isWrongPick = revealed && selected && !isCorrect;
        const state = isCorrect
          ? 'border-primary bg-primary-soft'
          : isWrongPick
            ? 'border-danger bg-danger-soft'
            : selected
              ? 'border-accent bg-accent-soft'
              : 'border-line bg-surface enabled:hover:bg-surface2';
        const badge = isCorrect
          ? 'border-primary-fill bg-primary-fill text-white'
          : isWrongPick
            ? 'border-danger-fill bg-danger-fill text-white'
            : selected
              ? 'border-accent-fill bg-accent-fill text-white'
              : 'border-line text-muted';
        return (
          <motion.button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled || revealed}
            onClick={() => onSelect(o.id)}
            whileTap={disabled || revealed ? undefined : { scale: 0.98, y: 2 }}
            className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 border-b-4 px-3.5 py-2.5 text-left text-[16px] transition-colors sm:text-[17px] ${state} ${revealed && !isCorrect && !isWrongPick ? 'opacity-55' : ''}`}
          >
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 text-sm font-extrabold ${badge}`}>
              {isCorrect ? <Check size={18} strokeWidth={3} /> : isWrongPick ? <X size={18} strokeWidth={3} /> : i + 1}
            </span>
            <span className="min-w-0 flex-1 py-0.5">
              {/* A tap on an option picks it, so its words never open a definition. */}
              <NoTerms>
                <Inline text={o.label} />
              </NoTerms>
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

interface NumberAnswerProps {
  value: string;
  onChange: (value: string) => void;
  /** After Check: whether the typed number was right. The field is then locked. */
  result?: 'right' | 'wrong';
  /** Why the text could not be read (no heart is lost). */
  error?: string;
  /** Touch screens type on NumberPad instead of the system keyboard. */
  touch: boolean;
  ref?: Ref<HTMLInputElement>;
}

/** The answer field of a typed question: the learner works the number out and types it. */
export function NumberAnswer({ value, onChange, result, error, touch, ref }: NumberAnswerProps) {
  const look =
    result === 'right'
      ? 'border-primary bg-primary-soft text-primary'
      : result === 'wrong'
        ? 'border-danger bg-danger-soft text-danger'
        : error
          ? 'border-danger bg-surface text-fg'
          : 'border-line bg-surface text-fg focus-within:border-accent';
  return (
    <div>
      <label htmlFor="typed-answer" className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-muted">
        Your answer · a whole number
      </label>
      <div className={`flex items-center gap-2 rounded-2xl border-2 border-b-4 px-4 transition-colors ${look}`}>
        <input
          id="typed-answer"
          ref={ref}
          value={value}
          onChange={(e) => onChange(cleanTyped(e.target.value))}
          readOnly={!!result}
          // The letter shortcuts (H hint, C calculator, N scratchpad) still work while this field has focus.
          data-shortcuts=""
          inputMode={touch ? 'none' : 'numeric'}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="?"
          aria-invalid={!!error}
          aria-describedby="typed-answer-note"
          className="h-14 min-w-0 flex-1 bg-transparent text-center font-mono text-3xl font-extrabold tabular-nums !outline-none placeholder:text-muted/60"
        />
        {result === 'right' && <Check size={26} strokeWidth={3} className="shrink-0" />}
        {result === 'wrong' && <X size={26} strokeWidth={3} className="shrink-0" />}
      </div>
      <p id="typed-answer-note" className={`mt-2 min-h-5 text-sm ${error ? 'font-bold text-danger' : 'text-muted'}`} aria-live="polite">
        {error || (result || touch ? '' : 'Type the number and press Enter.')}
      </p>
    </div>
  );
}

const PAD = ['1', '2', '3', '4', '5', 'back', '6', '7', '8', '9', '0', 'sign'];

/** On-screen keys for a typed answer on touch screens: the system keyboard would cover the question. */
export function NumberPad({ onKey }: { onKey: (key: string) => void }) {
  return (
    <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Number keys">
      {PAD.map((k) => (
        <button
          key={k}
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onKey(k)}
          aria-label={k === 'back' ? 'Delete' : k === 'sign' ? 'Change the sign' : k}
          className={`flex h-11 items-center justify-center rounded-xl border-2 border-b-4 border-line text-lg font-extrabold active:translate-y-[2px] active:border-b-2 ${
            /\d/.test(k) ? 'bg-surface2 text-fg' : 'bg-bg text-accent'
          }`}
        >
          {k === 'back' ? <Delete size={20} /> : k === 'sign' ? '±' : k}
        </button>
      ))}
    </div>
  );
}
