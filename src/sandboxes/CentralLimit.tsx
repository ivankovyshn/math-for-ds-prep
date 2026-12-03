import { useEffect, useMemo, useState } from 'react';
import { Action, Chip, COL, curvePath, Figure, num, SandboxCard, Slider, useNarrow, useSettled, type Goal } from './kit.tsx';

/** The central limit theorem by simulation: the mean of n draws, repeated 3,000 times, against N(μ, σ²/n). */
const SIZES = [1, 2, 5, 10, 20, 40];
const REPEATS = 3000;

const SOURCES = {
  die: { label: 'Die roll', draw: () => 1 + Math.floor(Math.random() * 6), mu: 3.5, sd: Math.sqrt(35 / 12), lo: 1, hi: 6 },
  skew: { label: 'Waiting time (skewed)', draw: () => -Math.log(1 - Math.random()), mu: 1, sd: 1, lo: 0, hi: 4 },
  coin: { label: 'Coin with p = 0.2', draw: () => (Math.random() < 0.2 ? 1 : 0), mu: 0.2, sd: 0.4, lo: 0, hi: 1 },
};
type Source = keyof typeof SOURCES;

export default function CentralLimit() {
  const narrow = useNarrow();
  const [src, setSrc] = useState<Source>('die');
  const [sizeIdx, setSizeIdx] = useState(0);
  const [round, setRound] = useState(0);
  const [seen, setSeen] = useState<Record<Source, number[]>>({ die: [], skew: [], coin: [] });
  const n = SIZES[sizeIdx];
  const D = SOURCES[src];

  // A size counts as seen once the slider rests on it, not when it is swept past.
  const settled = useSettled(`${src} ${n}`);
  useEffect(() => {
    if (settled !== `${src} ${n}`) return;
    setSeen((s) => (s[src].includes(n) ? s : { ...s, [src]: [...s[src], n] }));
  }, [settled, src, n]);

  const bins = narrow ? 30 : 40;
  const width = (D.hi - D.lo) / bins;
  const sim = useMemo(() => {
    const counts = new Array<number>(bins).fill(0);
    let s1 = 0;
    let s2 = 0;
    for (let k = 0; k < REPEATS; k++) {
      let t = 0;
      for (let j = 0; j < n; j++) t += D.draw();
      const m = t / n;
      s1 += m;
      s2 += m * m;
      if (m < D.lo || m > D.hi + 1e-9) continue;
      counts[Math.min(bins - 1, Math.floor((m - D.lo) / width))]++;
    }
    const mean = s1 / REPEATS;
    return { counts, sd: Math.sqrt(Math.max(0, s2 / REPEATS - mean * mean)) };
    // `round` draws a fresh set of samples.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, n, bins, round]);

  const W = narrow ? 360 : 600;
  const H = narrow ? 240 : 225;
  const X0 = 16;
  const PW = W - 2 * X0;
  const BASE = H - 33;
  const TOP = 14;
  const se = D.sd / Math.sqrt(n);
  const pdf = (x: number) => (Math.exp(-((x - D.mu) ** 2) / (2 * se * se)) / (se * Math.sqrt(2 * Math.PI))) * REPEATS * width;
  const top = Math.max(...sim.counts, pdf(D.mu));
  const sx = (x: number) => X0 + ((x - D.lo) / (D.hi - D.lo)) * PW;
  const sy = (c: number) => BASE - (c / top) * (BASE - TOP);

  const has = (a: number, b: number) => seen[src].includes(a) && seen[src].includes(b);
  const goals: Goal[] = [
    { id: 'bell', text: 'Turn the skewed waiting time into a bell', met: src === 'skew' && n >= 20 },
    { id: 'half', text: 'Check that 4 times the sample size halves the spread', met: has(5, 20) || has(10, 40) },
  ];

  return (
    <SandboxCard
      hint="The mean of n draws, repeated 3,000 times."
      actions={<Action onClick={() => setRound((r) => r + 1)}>Draw again</Action>}
      chips={
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(SOURCES) as Source[]).map((k) => (
            <Chip key={k} pressed={src === k} onClick={() => setSrc(k)}>
              {SOURCES[k].label}
            </Chip>
          ))}
        </div>
      }
      figure={
        <Figure w={W} h={H} label="Histogram of 3,000 sample means with the normal curve the theorem predicts">
          <line x1={X0} y1={BASE} x2={X0 + PW} y2={BASE} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          {sim.counts.map((c, i) =>
            c ? <rect key={i} x={X0 + (i * PW) / bins + 0.5} y={sy(c)} width={PW / bins - 1} height={BASE - sy(c)} style={{ fill: COL.accent, fillOpacity: 0.7 }} /> : null,
          )}
          <path d={curvePath(pdf, D.lo, D.hi, sx, (v) => Math.max(TOP - 4, sy(v)), 200)} style={{ fill: 'none', stroke: COL.warn, strokeWidth: 3 }} />
          <line x1={sx(D.mu)} y1={BASE} x2={sx(D.mu)} y2={TOP - 2} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeDasharray: '4 4' }} />
          {(
            [
              [D.lo, 'start', String(D.lo)],
              [D.mu, 'middle', `μ = ${D.mu}`],
              [D.hi, 'end', String(D.hi)],
            ] as const
          ).map(([v, anchor, label]) => (
            <text key={label} x={sx(v)} y={H - 12} textAnchor={anchor} style={{ fill: COL.muted, fontSize: 12, fontWeight: 800 }}>
              {label}
            </text>
          ))}
        </Figure>
      }
      sliders={<Slider id="clt-n" label="Sample size" min={0} max={SIZES.length - 1} step={1} value={sizeIdx} onChange={setSizeIdx} display={`n = ${n}`} />}
      readout={
        <>
          <p className="font-mono text-sm">
            SD of the 3,000 means: <span className="text-[22px] font-black">{num(sim.sd, 3)}</span>
          </p>
          <p className="font-mono text-sm">
            σ/√n = {num(D.sd, 3)}/√{n} = {num(se, 3)}
          </p>
          <p className="text-sm text-muted">
            <span className="text-warn-ink">Curve</span>: the normal distribution the theorem predicts. n = 1 shows the source itself.
          </p>
        </>
      }
      goals={goals}
    />
  );
}
