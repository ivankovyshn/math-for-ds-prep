import { useState } from 'react';
import { Action, COL, curvePath, factor, Figure, num, Pill, SandboxCard, Slider, useNarrow, type Goal } from './kit.tsx';

/** y = ax² + bx + c with its roots, vertex and discriminant; sm-02. */
const START = { a: 1, b: -2, c: -3 };

/** ax² + bx + c as it is written: no 1x, no + −3. */
function poly(terms: [number, string][]): string {
  let s = '';
  for (const [k, v] of terms) {
    if (Math.abs(k) < 1e-12) continue;
    const m = Math.abs(k) === 1 && v ? '' : num(Math.abs(k));
    s += s ? ` ${k < 0 ? '−' : '+'} ${m}${v}` : `${k < 0 ? '−' : ''}${m}${v}`;
  }
  return s || '0';
}

export default function Parabola() {
  const narrow = useNarrow();
  const [a, setA] = useState(START.a);
  const [b, setB] = useState(START.b);
  const [c, setC] = useState(START.c);

  const W = narrow ? 340 : 520;
  const H = narrow ? 280 : 260;
  const SX = narrow ? 25 : 40;
  const SY = narrow ? 12.5 : 12;
  const OX = W / 2;
  const OY = H / 2;
  const X = (x: number) => OX + x * SX;
  const Y = (y: number) => OY - y * SY;
  const xMax = W / 2 / SX + 0.3;

  const f = (x: number) => a * x * x + b * x + c;
  const D = b * b - 4 * a * c;
  const xv = a ? -b / (2 * a) : 0;
  const yv = f(xv);
  const roots = !a
    ? b
      ? [-c / b]
      : []
    : D > 1e-9
      ? [(-b - Math.sqrt(D)) / (2 * a), (-b + Math.sqrt(D)) / (2 * a)].sort((p, q) => p - q)
      : Math.abs(D) <= 1e-9
        ? [xv]
        : [];

  const grid = [];
  for (let x = -Math.floor(xMax); x <= Math.floor(xMax); x++) grid.push(<line key={`v${x}`} x1={X(x)} y1={0} x2={X(x)} y2={H} style={{ stroke: COL.line }} />);
  for (let y = -10; y <= 10; y += 2) grid.push(<line key={`h${y}`} x1={0} y1={Y(y)} x2={W} y2={Y(y)} style={{ stroke: COL.line }} />);

  const goals: Goal[] = [
    { id: 'one', text: 'Make exactly one root: D = 0', met: a !== 0 && Math.abs(D) <= 1e-9 },
    { id: 'none', text: 'Lift the parabola off the x-axis: no real roots', met: a !== 0 && D < -1e-9 },
    { id: 'vieta', text: 'Make the roots 2 and 3 (Vieta: their sum is −b/a, their product c/a)', met: roots.length === 2 && Math.abs(roots[0] - 2) < 1e-9 && Math.abs(roots[1] - 3) < 1e-9 },
  ];

  return (
    <SandboxCard
      hint="Move a, b and c and watch the roots and the vertex."
      actions={
        <Action
          onClick={() => {
            setA(START.a);
            setB(START.b);
            setC(START.c);
          }}
        >
          Reset
        </Action>
      }
      figure={
        <Figure w={W} h={H} label="The graph of y = ax² + bx + c with its roots and vertex">
          {grid}
          <line x1={0} y1={Y(0)} x2={W} y2={Y(0)} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <line x1={X(0)} y1={0} x2={X(0)} y2={H} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          {[-4, -2, 2, 4].map((x) => (
            <text key={x} x={X(x)} y={Y(0) + 18} textAnchor="middle" style={{ fill: COL.muted, fontSize: 12, fontWeight: 800 }}>
              {num(x)}
            </text>
          ))}
          {a !== 0 && <line x1={X(xv)} y1={0} x2={X(xv)} y2={H} style={{ stroke: COL.warn, strokeWidth: 1.5, strokeDasharray: '5 6', strokeOpacity: 0.8 }} />}
          <path d={curvePath(f, -xMax, xMax, X, Y)} style={{ fill: 'none', stroke: COL.accent, strokeWidth: 4, strokeLinecap: 'round' }} />
          {roots.map((r) => (
            <circle key={r} cx={X(r)} cy={Y(0)} r={8} style={{ fill: COL.primary, stroke: COL.bg, strokeWidth: 3 }} />
          ))}
          {a !== 0 && Math.abs(Y(yv)) < 2000 && <circle cx={X(xv)} cy={Y(yv)} r={8} style={{ fill: COL.warn, stroke: COL.bg, strokeWidth: 3 }} />}
        </Figure>
      }
      sliders={
        <>
          <Slider id="parabola-a" label="a" min={-2} max={2} step={0.25} value={a} onChange={setA} display={num(a)} />
          <Slider id="parabola-b" label="b" min={-6} max={6} step={0.5} value={b} onChange={setB} display={num(b)} />
          <Slider id="parabola-c" label="c" min={-8} max={8} step={0.5} value={c} onChange={setC} display={num(c)} />
        </>
      }
      readout={
        a === 0 ? (
          <>
            <p className="font-mono text-sm">y = {poly([[b, 'x'], [c, '']])}</p>
            <p>a = 0: this is a straight line, not a parabola.</p>
          </>
        ) : (
          <>
            <p className="font-mono text-sm">y = {poly([[a, 'x²'], [b, 'x'], [c, '']])}</p>
            <p className="font-mono text-sm">
              D = b² − 4ac = {num(b * b)} − 4·{factor(a)}·{factor(c)} = <span className="text-[22px] font-black">{num(D)}</span>
            </p>
            <p>{D > 1e-9 ? <Pill tone="ok">D &gt; 0 · two roots</Pill> : Math.abs(D) <= 1e-9 ? <Pill tone="mid">D = 0 · one root</Pill> : <Pill tone="bad">D &lt; 0 · no real roots</Pill>}</p>
            <p className="text-sm">
              <Key color={COL.primary} />
              {roots.length === 1 ? 'Root' : 'Roots'}: {roots.length ? roots.map((r) => num(r)).join(' and ') : 'none'} · <Key color={COL.warn} />
              vertex ({num(xv)}, {num(yv)})
            </p>
            <p className="text-sm text-muted">
              Vieta: x₁ + x₂ = −b/a = {num(-b / a)}, x₁x₂ = c/a = {num(c / a)}
              {D < -1e-9 && ' (the roots are complex)'}
            </p>
          </>
        )
      }
      goals={goals}
    />
  );
}

function Key({ color }: { color: string }) {
  return <span className="mr-1 inline-block h-[11px] w-[11px] rounded-full align-[-1px]" style={{ background: color }} />;
}
