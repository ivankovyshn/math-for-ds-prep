import { useState } from 'react';
import { Action, Chip, clamp, COL, Figure, gauss, num, SandboxCard, Slider, useNarrow, type Goal } from './kit.tsx';

/**
 * Confidence intervals x̄ ± z·σ/√n from many samples of a population with μ = 50 and σ = 10 (st-03). A sample is kept
 * as its standardised mean (x̄ − μ)/(σ/√n), so changing n or the level redraws the same samples.
 */
const MU = 50;
const SIGMA = 10;
const Z = { 90: 1.645, 95: 1.96, 99: 2.576 };
type Level = keyof typeof Z;
const N0 = 10;
const BATCH = 40;
const width = (level: Level, n: number) => (2 * Z[level] * SIGMA) / Math.sqrt(n);
const W0 = width(95, N0);
const draw = () => Array.from({ length: BATCH }, () => gauss());

export default function Intervals() {
  const narrow = useNarrow();
  const [level, setLevel] = useState<Level>(95);
  const [n, setN] = useState(N0);
  const [batch, setBatch] = useState(draw);
  const [earlier, setEarlier] = useState<number[]>([]);

  const W = narrow ? 340 : 520;
  const H = 290;
  const X = (v: number) => (narrow ? 14 + (v - 30) * 7.8 : 20 + (v - 30) * 12);
  const z = Z[level];
  const se = SIGMA / Math.sqrt(n);
  const half = z * se;
  const all = earlier.length + BATCH;
  const hits = batch.filter((d) => Math.abs(d) <= z).length;
  const covered = hits + earlier.filter((d) => Math.abs(d) <= z).length;
  const w = width(level, n);

  const goals: Goal[] = [
    { id: 'many', text: 'Draw 400 intervals and compare the hit rate with the level', met: all >= 400 },
    { id: 'narrow', text: 'Make the intervals half as wide as at the start', met: w <= W0 / 2 + 1e-9 },
    { id: 'trade', text: 'At 99%, find the smallest n whose intervals are no wider than at the start', met: level === 99 && w <= W0 + 1e-9 && width(99, n - 1) > W0 },
  ];

  return (
    <SandboxCard
      hint="Each line is one sample's interval x̄ ± z·σ/√n. Draw more samples; change the level and n."
      actions={
        <Action
          onClick={() => {
            setEarlier((e) => [...e, ...batch]);
            setBatch(draw());
          }}
        >
          Draw 40 more
        </Action>
      }
      chips={
        <div className="flex flex-wrap gap-1.5">
          {([90, 95, 99] as Level[]).map((k) => (
            <Chip key={k} pressed={level === k} onClick={() => setLevel(k)}>
              {k}%
            </Chip>
          ))}
        </div>
      }
      figure={
        <Figure w={W} h={H} label="Forty confidence intervals around the true mean; the ones that miss it are red">
          {Array.from({ length: 9 }, (_, i) => 30 + i * 5).map((v) => (
            <g key={v}>
              <line x1={X(v)} y1={6} x2={X(v)} y2={270} style={{ stroke: COL.line }} />
              {(!narrow || v % 10 === 0) && (
                <text x={X(v)} y={286} textAnchor="middle" style={{ fill: COL.muted, fontSize: 12, fontWeight: 800 }}>
                  {v}
                </text>
              )}
            </g>
          ))}
          {batch.map((d, i) => {
            const m = MU + se * d;
            const y = 24 + i * 6.1;
            return (
              <g key={i}>
                <line x1={X(clamp(m - half, 28, 72))} y1={y} x2={X(clamp(m + half, 28, 72))} y2={y} style={{ stroke: Math.abs(d) <= z ? COL.accent : COL.danger, strokeWidth: 3.4, strokeLinecap: 'round' }} />
                <circle cx={X(m)} cy={y} r={2.2} style={{ fill: COL.fg }} />
              </g>
            );
          })}
          <line x1={X(MU)} y1={20} x2={X(MU)} y2={270} style={{ stroke: COL.primary, strokeWidth: 2.5 }} />
          <text x={X(MU) + 6} y={16} style={{ fill: COL.primaryInk, fontSize: 15, fontWeight: 900 }}>
            μ
          </text>
        </Figure>
      }
      sliders={<Slider id="intervals-n" label="Sample size n" min={4} max={100} step={1} value={n} onChange={setN} display={String(n)} />}
      readout={
        <>
          <p>
            This batch: <b>{hits} of 40</b> intervals contain μ = 50.
          </p>
          <p className="font-mono text-sm">
            All {all} so far: <span className="text-[22px] font-black">{num((covered / all) * 100, 1)}%</span> at the {level}% level
          </p>
          <p className="font-mono text-sm text-muted">
            width = 2·{z}·σ/√n = 2·{z}·10/√{n} = {num(w, 1)}
          </p>
        </>
      }
      goals={goals}
    />
  );
}
