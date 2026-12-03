import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Circle, Hand } from 'lucide-react';
import { useMedia } from '../components/Tools.tsx';

/**
 * The parts every sandbox is built from: one card (hint and actions, chips, the figure, sliders, the live numbers
 * and the goals), plus dragging, tweening and number formatting. A sandbox only draws its figure and its numbers.
 */

/** Theme colours for SVG, as CSS variables so that light and dark mode need nothing extra. */
export const COL = {
  bg: 'var(--c-bg)',
  surface2: 'var(--c-surface2)',
  line: 'var(--c-line)',
  fg: 'var(--c-fg)',
  muted: 'var(--c-muted)',
  primary: 'var(--c-primary)',
  accent: 'var(--c-accent)',
  danger: 'var(--c-danger)',
  warn: 'var(--c-warn)',
  /** For text: warn and primary are too light to read on the light theme's background. */
  warnInk: 'var(--c-warn-ink)',
  primaryInk: 'var(--c-primary-ink)',
  violet: 'var(--c-violet)',
};

/** A number for reading: at most `d` decimals, no trailing zeros, a real minus sign. */
export function num(v: number, d = 2): string {
  if (!Number.isFinite(v)) return '∞';
  const s = String(Number(v.toFixed(d)));
  return s === '-0' ? '0' : s.startsWith('-') ? `−${s.slice(1)}` : s;
}

/** A factor inside a product: negative numbers in brackets, as in 4·1·(−3). */
export const factor = (v: number, d = 2) => (v < 0 ? `(${num(v, d)})` : num(v, d));

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A seeded random number generator (mulberry32): the same seed gives the same cloud of points on every visit. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A standard normal draw (Box–Muller). */
export function gauss(r: () => number = Math.random): number {
  let u = 0;
  let v = 0;
  while (!u) u = r();
  while (!v) v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** The standard normal distribution function Φ(z), accurate to about 10⁻⁷. */
export function Phi(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

/** The closed region between the x-axis and f over [x0, x1], for shading an area. */
export function areaPath(f: (x: number) => number, x0: number, x1: number, X: (x: number) => number, Y: (y: number) => number, steps = 120): string {
  if (x1 <= x0) return '';
  let d = `M${X(x0).toFixed(1)} ${Y(0).toFixed(1)}`;
  for (let i = 0; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    d += `L${X(x).toFixed(1)} ${Y(f(x)).toFixed(1)}`;
  }
  return `${d}L${X(x1).toFixed(1)} ${Y(0).toFixed(1)}Z`;
}

/**
 * The value once it has stayed the same for `ms`; undefined while it is still changing. A value that is only passed
 * on the way somewhere else (a slider swept from end to end) never settles.
 */
export function useSettled<T>(value: T, ms = 500): T | undefined {
  const [settled, setSettled] = useState<T | undefined>(undefined);
  useEffect(() => {
    setSettled(undefined);
    const id = window.setTimeout(() => setSettled(value), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return settled;
}

/** An SVG path through f over [x0, x1]; breaks where f is undefined or leaves the drawing. */
export function curvePath(f: (x: number) => number, x0: number, x1: number, X: (x: number) => number, Y: (y: number) => number, steps = 240): string {
  let d = '';
  let pen = false;
  for (let i = 0; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const y = f(x);
    if (!Number.isFinite(y) || Math.abs(Y(y)) > 4000) {
      pen = false;
      continue;
    }
    d += `${pen ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`;
    pen = true;
  }
  return d;
}

/** Narrow screens get figures of their own shape: a wide figure scaled to a phone is too small to drag. */
export const useNarrow = () => useMedia('(max-width: 519px)');

/** Runs an eased animation from 0 to 1; a new run or unmounting stops the previous one. Instant with reduced motion. */
export function useTween() {
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  return (ms: number, onFrame: (t: number) => void, onDone?: () => void) => {
    cancelAnimationFrame(frame.current);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onFrame(1);
      onDone?.();
      return;
    }
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      onFrame(k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
      if (k < 1) frame.current = requestAnimationFrame(step);
      else onDone?.();
    };
    frame.current = requestAnimationFrame(step);
  };
}

/**
 * Dragging handles in an SVG with a viewBox of w × h: an element with data-drag="key" starts a drag, and `onMove`
 * gets the pointer in viewBox units. Works with a mouse, a pen and a finger.
 */
export function useDrag(w: number, h: number, onMove: (key: string, x: number, y: number) => void) {
  const key = useRef<string | null>(null);
  const at = (e: ReactPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * w, ((e.clientY - r.top) / r.height) * h] as const;
  };
  return {
    onPointerDown(e: ReactPointerEvent<SVGSVGElement>) {
      const t = (e.target as Element).closest('[data-drag]');
      if (!t) return;
      key.current = t.getAttribute('data-drag');
      e.currentTarget.setPointerCapture(e.pointerId);
      e.preventDefault();
    },
    onPointerMove(e: ReactPointerEvent<SVGSVGElement>) {
      if (key.current !== null) onMove(key.current, ...at(e));
    },
    onPointerUp() {
      key.current = null;
    },
    onPointerCancel() {
      key.current = null;
    },
  };
}

/** A round handle to drag: a visible dot and a larger invisible target for a finger. */
export function Handle({ x, y, id, color }: { x: number; y: number; id: string; color: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={9} style={{ fill: color, stroke: COL.bg, strokeWidth: 3 }} />
      <circle cx={x} cy={y} r={24} data-drag={id} style={{ fill: 'transparent', cursor: 'grab' }} />
    </g>
  );
}

export function Figure({ w, h, label, drag, children }: { w: number; h: number; label: string; drag?: ReturnType<typeof useDrag>; children: ReactNode }) {
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className="block w-full touch-none select-none rounded-xl bg-bg" {...drag}>
      {children}
    </svg>
  );
}

export function Chip({ pressed, onClick, children }: { pressed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={`rounded-full border-2 px-3 py-0.5 text-sm font-bold transition-colors ${
        pressed ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-bg text-fg hover:border-muted'
      }`}
    >
      {children}
    </button>
  );
}

export function Action({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-xl border-2 border-b-4 border-line bg-surface2 px-3 py-1 text-[13px] font-extrabold active:translate-y-[2px] active:border-b-2"
    >
      {children}
    </button>
  );
}

export function Slider({ id, label, min, max, step, value, onChange, display }: { id: string; label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; display: string }) {
  return (
    <label htmlFor={id} className="grid grid-cols-[minmax(4.5rem,max-content)_minmax(0,1fr)_4.25rem] items-center gap-3 text-sm">
      <span className="font-extrabold text-muted">{label}</span>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="my-1.5 w-full accent-[var(--c-accent)]" />
      <output htmlFor={id} className="text-right font-mono tabular-nums">
        {display}
      </output>
    </label>
  );
}

export interface Goal {
  id: string;
  text: ReactNode;
  /** Whether the figure meets the goal right now; once met, it stays ticked for this visit. */
  met: boolean;
}

export function Pill({ tone, children }: { tone: 'ok' | 'mid' | 'bad'; children: ReactNode }) {
  const look = { ok: 'bg-primary-soft text-primary-ink', mid: 'bg-warn/15 text-warn-ink', bad: 'bg-danger-soft text-danger' }[tone];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-extrabold ${look}`}>{children}</span>;
}

/** How long a goal must stay met before it is ticked: sweeping a slider past the answer does not count. */
const HOLD_MS = 500;

/** The card around one sandbox, in the look of the lecture's other boxes. */
export function SandboxCard(p: { hint: string; actions?: ReactNode; chips?: ReactNode; figure: ReactNode; sliders?: ReactNode; readout: ReactNode; goals: Goal[] }) {
  const [done, setDone] = useState<string[]>([]);
  const timers = useRef(new Map<string, number>());
  const newly = p.goals.filter((g) => g.met && !done.includes(g.id)).map((g) => g.id).join(' ');
  useEffect(() => {
    const ids = newly ? newly.split(' ') : [];
    for (const [id, timer] of timers.current) {
      if (ids.includes(id)) continue;
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
    for (const id of ids) {
      if (timers.current.has(id)) continue;
      const tick = () => {
        timers.current.delete(id);
        setDone((d) => (d.includes(id) ? d : [...d, id]));
      };
      timers.current.set(id, window.setTimeout(tick, HOLD_MS));
    }
  }, [newly]);
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  return (
    <section className="space-y-3.5 rounded-2xl border-2 border-b-4 border-line bg-surface p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-accent">
          <Hand size={15} className="shrink-0" /> Try it
        </h3>
        <span className="min-w-0 flex-[1_1_12rem] text-sm text-muted">{p.hint}</span>
        {p.actions && <div className="flex flex-wrap gap-1.5">{p.actions}</div>}
      </div>
      {p.chips && <div className="flex flex-wrap gap-x-3.5 gap-y-2">{p.chips}</div>}
      {p.figure}
      {p.sliders && <div className="space-y-1">{p.sliders}</div>}
      <div className="grid gap-x-6 gap-y-4 border-t-2 border-line pt-3.5 sm:grid-cols-2">
        <div className="min-w-0 space-y-1.5 text-[15px] leading-relaxed" aria-live="polite">
          {p.readout}
        </div>
        <div>
          <div className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-muted">Goals</div>
          <ul className="space-y-1.5">
            {p.goals.map((g) => {
              const ticked = done.includes(g.id);
              return (
                <li key={g.id} className={`flex gap-2 text-sm leading-snug ${ticked ? 'text-primary-ink' : 'text-muted'}`}>
                  <motion.span key={String(ticked)} initial={ticked ? { scale: 0.4 } : false} animate={{ scale: 1 }} className="mt-px shrink-0">
                    {ticked ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                  </motion.span>
                  <span>{g.text}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
