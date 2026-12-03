import { useState } from 'react';
import { Action, clamp, COL, curvePath, Figure, Handle, num, SandboxCard, Slider, useDrag, useNarrow, useTween, type Goal } from './kit.tsx';

/** The secant through (a, f(a)) and (a + h, f(a + h)) turning into the tangent as h shrinks (ca-02). */
const f = (x: number) => (x * x * x) / 6 - x;
const fp = (x: number) => (x * x) / 2 - 1;
/** The h slider is logarithmic: 0 gives h = 2, 100 gives h = 0.001. */
const hOf = (s: number) => 2 * Math.pow(0.0005, s / 100);
const A0 = -2;

export default function Secant() {
  const narrow = useNarrow();
  const tween = useTween();
  const [a, setA] = useState(A0);
  const [s, setS] = useState(0);

  const W = narrow ? 340 : 520;
  const H = narrow ? 280 : 260;
  const SX = narrow ? 44 : 68;
  const SY = narrow ? 28 : 29;
  const OX = W / 2;
  const OY = H / 2;
  const X = (x: number) => OX + x * SX;
  const Y = (y: number) => OY - y * SY;
  const xMax = W / 2 / SX;

  const h = hOf(s);
  const m = (f(a + h) - f(a)) / h;
  const d = fp(a);
  const line = (slope: number) => ({ x1: X(-5), y1: Y(f(a) + slope * (-5 - a)), x2: X(5), y2: Y(f(a) + slope * (5 - a)) });

  const drag = useDrag(W, H, (_, x) => setA(Math.round(clamp((x - OX) / SX, -3, 3) * 100) / 100));
  const shrink = () => {
    const from = s;
    tween(1600, (k) => setS(Math.round(from + (100 - from) * k)));
  };

  const grid = [];
  for (let x = -Math.floor(xMax); x <= Math.floor(xMax); x++) grid.push(<line key={`v${x}`} x1={X(x)} y1={0} x2={X(x)} y2={H} style={{ stroke: COL.line }} />);
  for (let y = -4; y <= 4; y++) grid.push(<line key={`h${y}`} x1={0} y1={Y(y)} x2={W} y2={Y(y)} style={{ stroke: COL.line }} />);

  const goals: Goal[] = [
    { id: 'match', text: 'Shrink h until the secant slope matches f′(a) to 2 decimals', met: Math.abs(m - d) < 0.005 },
    { id: 'flat', text: 'Find a point where the tangent is flat: f′(a) = 0', met: Math.abs(d) < 0.01 },
  ];

  return (
    <SandboxCard
      hint="Shrink h, or drag the point along the curve."
      actions={
        <>
          <Action onClick={shrink}>Let h → 0</Action>
          <Action
            onClick={() => {
              setA(A0);
              setS(0);
            }}
          >
            Reset
          </Action>
        </>
      }
      figure={
        <Figure w={W} h={H} label="A secant line through two points of a cubic, approaching the tangent line as h shrinks" drag={drag}>
          {grid}
          <line x1={0} y1={Y(0)} x2={W} y2={Y(0)} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <line x1={X(0)} y1={0} x2={X(0)} y2={H} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <line {...line(d)} style={{ stroke: COL.primary, strokeWidth: 2.5, strokeDasharray: '8 6' }} />
          <line {...line(m)} style={{ stroke: COL.warn, strokeWidth: 3 }} />
          <path d={curvePath(f, -xMax, xMax, X, Y)} style={{ fill: 'none', stroke: COL.fg, strokeWidth: 3.5, strokeLinecap: 'round' }} />
          {h > 0.25 && (
            <g style={{ stroke: COL.muted, strokeWidth: 1.5, strokeDasharray: '4 4' }}>
              <line x1={X(a)} y1={Y(f(a))} x2={X(a + h)} y2={Y(f(a))} />
              <line x1={X(a + h)} y1={Y(f(a))} x2={X(a + h)} y2={Y(f(a + h))} />
            </g>
          )}
          {h > 0.25 && (
            <text x={(X(a) + X(a + h)) / 2} y={Y(f(a)) + (f(a + h) > f(a) ? 18 : -8)} textAnchor="middle" style={{ fill: COL.muted, fontSize: 13, fontWeight: 800 }}>
              h
            </text>
          )}
          <circle cx={X(a + h)} cy={Y(f(a + h))} r={7} style={{ fill: COL.warn, stroke: COL.bg, strokeWidth: 3 }} />
          <Handle x={X(a)} y={Y(f(a))} id="a" color={COL.danger} />
        </Figure>
      }
      sliders={
        <>
          <Slider id="secant-a" label="Point a" min={-3} max={3} step={0.01} value={a} onChange={setA} display={num(a)} />
          <Slider id="secant-h" label="Step h" min={0} max={100} step={1} value={s} onChange={setS} display={num(h, 3)} />
        </>
      }
      readout={
        <>
          <p className="font-mono text-sm">
            <span className="text-warn-ink">secant</span>: (f(a + h) − f(a)) / h = <span className="text-[22px] font-black">{num(m, 3)}</span>
          </p>
          <p className="font-mono text-sm">
            <span className="text-primary-ink">tangent</span>: f′(a) = a²/2 − 1 = {num(d, 3)}
          </p>
          <p className="text-sm text-muted">
            f(x) = x³/6 − x. The secant is off by {num(Math.abs(m - d), 4)}.
          </p>
        </>
      }
      goals={goals}
    />
  );
}
