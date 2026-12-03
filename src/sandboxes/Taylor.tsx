import { useState } from 'react';
import { Chip, COL, curvePath, Figure, num, SandboxCard, Slider, useNarrow, type Goal } from './kit.tsx';

/** A function and its Taylor polynomial Tₙ at a = 0, with the range of x where the two agree to 0.05 (ca-03). */
const fact = (k: number): number => (k < 2 ? 1 : k * fact(k - 1));

/** Each function as its Maclaurin coefficients: Tₙ(x) = Σ c(k) xᵏ, and the term written as ±xᵏ/den. */
const FN = {
  sin: { label: 'sin x', f: Math.sin, c: (k: number) => (k % 2 ? ((k - 1) / 2) % 2 ? -1 / fact(k) : 1 / fact(k) : 0), den: fact },
  exp: { label: 'eˣ', f: Math.exp, c: (k: number) => 1 / fact(k), den: fact },
  ln: { label: 'ln(1 + x)', f: (x: number) => (x > -1 ? Math.log(1 + x) : NaN), c: (k: number) => (k ? (k % 2 ? 1 : -1) / k : 0), den: (k: number) => k },
};
type Fn = keyof typeof FN;

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const SUB = '₀₁₂₃₄₅₆₇₈₉';
const digits = (k: number, set: string) => [...String(k)].map((c) => set[Number(c)]).join('');
const TOL = 0.05;

export default function Taylor() {
  const narrow = useNarrow();
  const [fn, setFn] = useState<Fn>('sin');
  const [n, setN] = useState(3);
  const F = FN[fn];
  const T = (x: number) => {
    let s = 0;
    for (let k = 0; k <= n; k++) s += F.c(k) * x ** k;
    return s;
  };

  const W = narrow ? 340 : 520;
  const H = 260;
  const SX = narrow ? 24 : 38;
  const SY = narrow ? 28 : 30;
  const OX = W / 2;
  const OY = 118;
  const X = (x: number) => OX + x * SX;
  const Y = (y: number) => OY - y * SY;
  const xMax = W / 2 / SX;
  const plotH = 228;

  // Walk out from 0 until the polynomial is more than TOL away.
  let lo = 0;
  let hi = 0;
  for (let x = 0; x <= xMax; x += 0.01) {
    if (!(Math.abs(F.f(x) - T(x)) < TOL)) break;
    hi = x;
  }
  for (let x = 0; x >= -xMax; x -= 0.01) {
    if (!(Math.abs(F.f(x) - T(x)) < TOL)) break;
    lo = x;
  }

  const terms: string[] = [];
  let count = 0;
  for (let k = 0; k <= n; k++) {
    const ck = F.c(k);
    if (!ck) continue;
    count++;
    if (terms.length === 5) continue;
    const body = k === 0 ? '1' : k === 1 ? 'x' : `x${digits(k, SUP)}/${F.den(k)}`;
    terms.push(`${terms.length ? (ck < 0 ? ' − ' : ' + ') : ck < 0 ? '−' : ''}${body}`);
  }

  const grid = [];
  for (let x = -Math.floor(xMax); x <= Math.floor(xMax); x++) grid.push(<line key={`v${x}`} x1={X(x)} y1={0} x2={X(x)} y2={plotH} style={{ stroke: COL.line }} />);
  for (let y = -3; y <= 3; y++) grid.push(<line key={`h${y}`} x1={0} y1={Y(y)} x2={W} y2={Y(y)} style={{ stroke: COL.line }} />);

  const goals: Goal[] = [
    { id: 'sin', text: 'Make the polynomial cover sin x on all of [−π, π]', met: fn === 'sin' && lo <= -Math.PI && hi >= Math.PI },
    { id: 'exp', text: 'Cover eˣ on [−3, 3]', met: fn === 'exp' && lo <= -3 && hi >= 3 },
    { id: 'ln', text: 'Give ln(1 + x) all 12 terms: past x = 1 they do not help', met: fn === 'ln' && n === 12 },
  ];

  return (
    <SandboxCard
      hint="Pick a function and add terms."
      chips={
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(FN) as Fn[]).map((k) => (
            <Chip key={k} pressed={fn === k} onClick={() => setFn(k)}>
              {FN[k].label}
            </Chip>
          ))}
        </div>
      }
      figure={
        <Figure w={W} h={H} label="A function and its Taylor polynomial at 0, with the range where they agree marked below">
          {grid}
          <line x1={0} y1={Y(0)} x2={W} y2={Y(0)} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <line x1={X(0)} y1={0} x2={X(0)} y2={plotH} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <rect x={X(lo)} y={0} width={X(hi) - X(lo)} height={plotH} style={{ fill: COL.primary, fillOpacity: 0.08 }} />
          <rect x={X(lo)} y={plotH + 6} width={Math.max(X(hi) - X(lo), 4)} height={14} rx={7} style={{ fill: COL.primary, fillOpacity: 0.85 }} />
          <path d={curvePath(F.f, -xMax, xMax, X, Y, 400)} style={{ fill: 'none', stroke: COL.fg, strokeWidth: 4, strokeLinecap: 'round' }} />
          <path d={curvePath(T, -xMax, xMax, X, Y, 400)} style={{ fill: 'none', stroke: COL.warn, strokeWidth: 3, strokeDasharray: '9 6' }} />
          {[-6, -4, -2, 2, 4, 6]
            .filter((x) => Math.abs(x) < xMax)
            .map((x) => (
              <text key={x} x={X(x)} y={Y(0) + 18} textAnchor="middle" style={{ fill: COL.muted, fontSize: 12, fontWeight: 800 }}>
                {num(x)}
              </text>
            ))}
        </Figure>
      }
      sliders={<Slider id="taylor-n" label="Degree n" min={0} max={12} step={1} value={n} onChange={setN} display={String(n)} />}
      readout={
        <>
          <p className="font-mono text-sm">
            <span className="text-warn-ink">T{digits(n, SUB)}(x)</span> = {terms.join('') || '0'}
            {count > terms.length && ' + …'}
          </p>
          <p className="text-sm">
            <span className="mr-1 inline-block h-[11px] w-[11px] rounded-full bg-primary align-[-1px]" />
            Within {TOL} of {F.label} for x in [{num(lo)}, {num(hi)}]
          </p>
          <p className="text-sm text-muted">The solid curve is {F.label}; the dashed one is the polynomial.</p>
        </>
      }
      goals={goals}
    />
  );
}
