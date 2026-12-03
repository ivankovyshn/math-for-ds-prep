import { useState } from 'react';
import { Chip, COL, curvePath, Figure, num, Pill, SandboxCard, Slider, useNarrow, type Goal } from './kit.tsx';

/** Riemann sums of f(x) = x²/3 + 1/2 on [0, 3], whose exact area is 4.5 (ca-04). */
const f = (x: number) => (x * x) / 3 + 0.5;
const EXACT = 4.5;
const RULES = { left: 'Left', mid: 'Midpoint', right: 'Right' };
type Rule = keyof typeof RULES;

export default function Riemann() {
  const narrow = useNarrow();
  const [rule, setRule] = useState<Rule>('left');
  const [n, setN] = useState(4);

  const W = narrow ? 340 : 520;
  const H = narrow ? 240 : 260;
  const X = (x: number) => (narrow ? 24 + x * 100 : 46 + x * 148);
  const Y = (y: number) => (narrow ? 214 - y * 52 : 228 - y * 56);

  const dx = 3 / n;
  let sum = 0;
  const rects = [];
  for (let i = 0; i < n; i++) {
    const x = i * dx;
    const at = rule === 'left' ? x : rule === 'mid' ? x + dx / 2 : x + dx;
    const v = f(at);
    sum += v * dx;
    rects.push(
      <g key={i}>
        <rect x={X(x)} y={Y(v)} width={X(x + dx) - X(x)} height={Y(0) - Y(v)} style={{ fill: COL.accent, fillOpacity: 0.26, stroke: COL.accent, strokeWidth: n > 30 ? 0.6 : 1.5 }} />
        {n <= 16 && <circle cx={X(at)} cy={Y(v)} r={4.5} style={{ fill: COL.warn, stroke: COL.bg, strokeWidth: 2 }} />}
      </g>,
    );
  }
  const err = sum - EXACT;
  const tone = Math.abs(err) < 0.01 ? 'ok' : Math.abs(err) < 0.1 ? 'mid' : 'bad';

  const goals: Goal[] = [
    { id: 'mid', text: 'Get within 0.01 of the exact area with midpoints', met: rule === 'mid' && Math.abs(err) < 0.01 },
    { id: 'left', text: 'Get the left sum within 0.1: how many rectangles does it take?', met: rule === 'left' && Math.abs(err) < 0.1 },
  ];

  return (
    <SandboxCard
      hint="Choose where each rectangle takes its height, then add rectangles."
      chips={
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(RULES) as Rule[]).map((k) => (
            <Chip key={k} pressed={rule === k} onClick={() => setRule(k)}>
              {RULES[k]}
            </Chip>
          ))}
        </div>
      }
      figure={
        <Figure w={W} h={H} label="Rectangles under the curve y = x²/3 + 1/2 on the interval from 0 to 3">
          {[1, 2, 3, 4].map((y) => (
            <line key={y} x1={0} y1={Y(y)} x2={W} y2={Y(y)} style={{ stroke: COL.line }} />
          ))}
          {rects}
          <line x1={0} y1={Y(0)} x2={W} y2={Y(0)} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <line x1={X(0)} y1={0} x2={X(0)} y2={H} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <path d={curvePath(f, 0, 3.15, X, Y)} style={{ fill: 'none', stroke: COL.fg, strokeWidth: 4, strokeLinecap: 'round' }} />
          {[0, 1, 2, 3].map((x) => (
            <text key={x} x={X(x)} y={Y(0) + 20} textAnchor="middle" style={{ fill: COL.muted, fontSize: 12, fontWeight: 800 }}>
              {x}
            </text>
          ))}
        </Figure>
      }
      sliders={<Slider id="riemann-n" label="Rectangles n" min={1} max={60} step={1} value={n} onChange={setN} display={String(n)} />}
      readout={
        <>
          <p className="font-mono text-sm">
            Δx = 3/{n} = {num(dx, 4)}
          </p>
          <p className="font-mono text-sm">
            Σ f(xᵢ)Δx = <span className="text-[22px] font-black">{num(sum, 4)}</span>
          </p>
          <p className="font-mono text-sm">exact: ∫₀³ (x²/3 + 1/2) dx = 4.5</p>
          <p>
            <Pill tone={tone}>
              error {err >= 0 ? '+' : '−'}
              {num(Math.abs(err), 4)}
            </Pill>
          </p>
        </>
      }
      goals={goals}
    />
  );
}
