import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Flame, X } from 'lucide-react';
import { currentStreak, useProgress } from '../store/useProgress.ts';
import { addDays, localDate, parseDate, weekStart } from '../lib/streak.ts';
import { Button, IconButton } from './ui.tsx';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
/** Dark text on the yellow-orange of a practiced day reads in both themes. */
const ON_WARN = 'text-[#2b1d00]';

function useStreak() {
  const streak = useProgress((s) => currentStreak(s));
  const doneToday = useProgress((s) => s.lastActiveDate === localDate());
  const longest = useProgress((s) => Math.max(s.longestStreak, s.streakCount));
  const activeDays = useProgress((s) => s.activeDays);
  const days = useMemo(() => new Set(activeDays), [activeDays]);
  return { streak, doneToday, longest, days };
}

/** The last seven days up to today: a flame on each day with a finished session. */
function WeekRow({ days, pop }: { days: ReadonlySet<string>; pop?: string }) {
  const today = localDate();
  return (
    <div className="flex justify-between gap-1.5" aria-label="The last seven days">
      {Array.from({ length: 7 }, (_, i) => {
        const day = addDays(today, i - 6);
        const label = WEEKDAYS[(parseDate(day).getDay() + 6) % 7];
        const done = days.has(day);
        return (
          <div key={day} className="flex flex-1 flex-col items-center gap-1.5">
            <span className={`text-xs font-extrabold ${day === today ? 'text-fg' : 'text-muted'}`}>{label}</span>
            <motion.span
              initial={day === pop ? { scale: 0 } : false}
              animate={{ scale: 1 }}
              transition={{ delay: 0.5, type: 'spring', stiffness: 300, damping: 12 }}
              className={`flex h-9 w-9 items-center justify-center rounded-full ${done ? `bg-warn ${ON_WARN}` : 'bg-surface2'} ${day === today && !done ? 'ring-2 ring-warn' : ''}`}
              aria-label={`${parseDate(day).toLocaleDateString('en-US', { weekday: 'long' })}: ${done ? 'practiced' : day === today ? 'not yet' : 'no practice'}`}
            >
              {done && <Flame size={18} fill="currentColor" />}
            </motion.span>
          </div>
        );
      })}
    </div>
  );
}

function MonthCalendar({ days }: { days: ReadonlySet<string> }) {
  const today = localDate();
  const [month, setMonth] = useState(() => today.slice(0, 7)); // YYYY-MM
  const first = `${month}-01`;
  const start = weekStart(first);
  const lastOfMonth = addDays(`${addDays(first, 31).slice(0, 7)}-01`, -1);
  const cells: string[] = [];
  for (let d = start; d <= lastOfMonth || cells.length % 7; d = addDays(d, 1)) cells.push(d);
  const practiced = cells.filter((d) => d.startsWith(month) && days.has(d)).length;
  const shift = (n: number) => setMonth(addDays(`${month}-15`, n * 30).slice(0, 7));
  const earliest = [...days].sort()[0]?.slice(0, 7) ?? today.slice(0, 7);

  return (
    <section className="rounded-2xl border-2 border-line p-3">
      <div className="mb-2 flex items-center justify-between">
        <IconButton label="Previous month" className="!h-9 !w-9 !border-0 disabled:opacity-30" disabled={month <= earliest} onClick={() => shift(-1)}><ChevronLeft size={18} /></IconButton>
        <div className="text-center leading-tight">
          <div className="font-extrabold">{parseDate(first).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</div>
          <div className="text-xs text-muted">{practiced} day{practiced === 1 ? '' : 's'} practiced</div>
        </div>
        <IconButton label="Next month" className="!h-9 !w-9 !border-0 disabled:opacity-30" disabled={month >= today.slice(0, 7)} onClick={() => shift(1)}><ChevronRight size={18} /></IconButton>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-sm">
        {WEEKDAYS.map((w, i) => <div key={i} className="pb-1 text-xs font-extrabold text-muted">{w}</div>)}
        {cells.map((d) => {
          const inMonth = d.startsWith(month);
          const done = inMonth && days.has(d);
          // Consecutive practiced days are joined into one band, as a streak reads at a glance.
          const joinLeft = done && days.has(addDays(d, -1)) && addDays(d, -1).startsWith(month) && weekStart(d) !== d;
          const joinRight = done && days.has(addDays(d, 1)) && addDays(d, 1).startsWith(month) && weekStart(addDays(d, 1)) !== addDays(d, 1);
          return (
            <div key={d} className="relative flex h-9 items-center justify-center">
              {joinLeft && <span className="absolute inset-y-1 left-0 right-1/2 bg-warn/35" />}
              {joinRight && <span className="absolute inset-y-1 left-1/2 right-0 bg-warn/35" />}
              <span
                className={`relative flex h-8 w-8 items-center justify-center rounded-full font-bold tabular-nums ${
                  !inMonth ? 'text-transparent' : done ? `bg-warn ${ON_WARN}` : d > today ? 'text-muted/50' : 'text-muted'
                } ${inMonth && d === today && !done ? 'ring-2 ring-warn' : ''}`}
              >
                {Number(d.slice(8))}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function streakLine(streak: number, doneToday: boolean, everPracticed: boolean): string {
  if (doneToday) return `You practiced today. Come back tomorrow to make it ${streak + 1}.`;
  if (streak > 0) return `Finish a practice session today to keep your ${streak}-day streak.`;
  if (everPracticed) return 'Your streak ended. Finish a practice session to start a new one.';
  return 'Finish a practice session to start a streak.';
}

/** The flame in the header: lit once today's session is done, an outline while the streak waits for today. */
export function StreakButton() {
  const { streak, doneToday, longest, days } = useStreak();
  const [open, setOpen] = useState(false);
  const atRisk = streak > 0 && !doneToday;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={streakLine(streak, doneToday, days.size > 0)}
        aria-label={`Daily streak: ${streak} day${streak === 1 ? '' : 's'}${atRisk ? ', practice today to keep it' : ''}`}
        className={`flex h-11 shrink-0 items-center gap-1 rounded-xl px-2.5 font-extrabold tabular-nums transition-colors hover:bg-surface ${streak > 0 ? 'text-warn' : 'text-muted'}`}
      >
        <Flame size={20} fill={doneToday ? 'currentColor' : 'none'} /> {streak}
      </button>

      {/* Portalled: the header's backdrop blur would otherwise pin a fixed overlay inside the header. */}
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-30 flex items-end justify-center bg-black/60 sm:items-center sm:p-5" onClick={() => setOpen(false)}>
              <motion.div
                initial={{ y: 40 }}
                animate={{ y: 0 }}
                exit={{ y: 40 }}
                role="dialog"
                aria-modal="true"
                aria-label="Daily streak"
                onClick={(e) => e.stopPropagation()}
                className="max-h-[88dvh] w-full max-w-md space-y-5 overflow-y-auto rounded-t-3xl border-2 border-line bg-surface p-5 sm:rounded-3xl"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className={`text-5xl font-black tabular-nums ${streak > 0 ? 'text-warn' : 'text-muted'}`}>{streak}</div>
                    <h2 className="text-xl font-extrabold">day streak</h2>
                  </div>
                  <Flame size={64} className={`ml-auto mt-1 ${streak > 0 ? 'text-warn' : 'text-muted'}`} fill={doneToday ? 'currentColor' : 'none'} />
                  <IconButton label="Close" onClick={() => setOpen(false)}><X size={20} /></IconButton>
                </div>
  
                <p className={`rounded-2xl px-4 py-3 text-sm font-bold ${atRisk ? 'bg-warn/15 text-fg' : 'bg-surface2 text-muted'}`}>{streakLine(streak, doneToday, days.size > 0)}</p>
  
                <WeekRow days={days} />
                <MonthCalendar days={days} />
  
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="rounded-2xl bg-surface2 px-3 py-2.5">
                    <div className="text-2xl font-black tabular-nums">{longest}</div>
                    <div className="text-xs font-bold text-muted">Longest streak</div>
                  </div>
                  <div className="rounded-2xl bg-surface2 px-3 py-2.5">
                    <div className="text-2xl font-black tabular-nums">{days.size}</div>
                    <div className="text-xs font-bold text-muted">Days practiced</div>
                  </div>
                </div>
  
                <p className="text-xs text-muted">A day counts when you finish any practice session: a lesson, a module test, Mistakes or Review.</p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}

/** Shown after the first finished session of the day, before the session's result. */
export function StreakCelebration({ onContinue }: { onContinue: () => void }) {
  const { streak, longest, days } = useStreak();
  const [shown, setShown] = useState(streak - 1);

  useEffect(() => {
    const t = setTimeout(() => setShown(streak), 650);
    return () => clearTimeout(t);
  }, [streak]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onContinue]);

  const record = streak > 1 && streak >= longest;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-6 px-5 py-10 text-center">
      <motion.div
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: [0.3, 1.15, 1], opacity: 1 }}
        transition={{ duration: 0.6, times: [0, 0.6, 1] }}
        className="text-warn"
      >
        <Flame size={120} fill="currentColor" strokeWidth={1.5} />
      </motion.div>
      <div>
        <div className="h-20 overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={shown}
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -60, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              className="text-7xl font-black tabular-nums text-warn"
            >
              {shown}
            </motion.div>
          </AnimatePresence>
        </div>
        <h1 className="text-3xl font-extrabold">{streak === 1 ? 'Streak started!' : 'day streak!'}</h1>
        <p className="mt-2 text-muted">
          {streak === 1
            ? 'You practiced today. Come back tomorrow to make it 2.'
            : record
              ? `Your longest streak yet. Come back tomorrow to make it ${streak + 1}.`
              : `Come back tomorrow to make it ${streak + 1}.`}
        </p>
      </div>
      <div className="w-full rounded-2xl border-2 border-line bg-surface p-4">
        <WeekRow days={days} pop={localDate()} />
      </div>
      <Button full onClick={onContinue}>Continue</Button>
    </div>
  );
}
