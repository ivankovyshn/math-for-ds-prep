import { useState } from 'react';
import { Action, clamp, COL, Figure, Handle, num, SandboxCard, Slider, useDrag, useNarrow, type Goal } from './kit.tsx';

/**
 * The projection p = x̂a of b onto the line through a, with x̂ = a·b / a·a and the error e = b − p (la-09). A point
 * q = t·a on the line shows that p is the closest one.
 */
type V = [number, number];
const A0: V = [4, 1];
const B0: V = [2, 3];
const T0 = 1;
const dot = (u: V, v: V) => u[0] * v[0] + u[1] * v[1];
const vec = (v: V) => `(${num(v[0])}, ${num(v[1])})`;

export default function Projection() {
  const narrow = useNarrow();
  const [a, setA] = useState<V>(A0);
  const [b, setB] = useState<V>(B0);
  const [t, setT] = useState(T0);

  const W = narrow ? 340 : 520;
  const H = narrow ? 300 : 280;
  const U = narrow ? 34 : 40;
  const OX = narrow ? 100 : 170;
  const OY = narrow ? 210 : 196;
  const P = (x: number, y: number): V => [OX + x * U, OY - y * U];
  const xLo = -Math.floor(OX / U);
  const xHi = Math.floor((W - OX) / U);
  const yLo = -Math.floor((H - OY) / U);
  const yHi = Math.floor(OY / U);

  const aa = dot(a, a);
  const ab = dot(a, b);
  const xh = ab / aa;
  const p: V = [xh * a[0], xh * a[1]];
  const e: V = [b[0] - p[0], b[1] - p[1]];
  const en = Math.hypot(...e);
  const q: V = [t * a[0], t * a[1]];
  const qb = Math.hypot(b[0] - q[0], b[1] - q[1]);
  const na = Math.sqrt(aa);
  const u: V = [a[0] / na, a[1] / na];

  const drag = useDrag(W, H, (key, x, y) => {
    const gx = (x - OX) / U;
    const gy = (OY - y) / U;
    if (key === 'q') {
      setT(clamp(Math.round(((gx * a[0] + gy * a[1]) / aa) * 100) / 100, -3, 5));
      return;
    }
    const v: V = [clamp(Math.round(gx * 2) / 2, xLo, xHi), clamp(Math.round(gy * 2) / 2, yLo, yHi)];
    if (key === 'a') {
      if (Math.hypot(...v) >= 1) setA(v);
    } else setB(v);
  });

  const grid = [];
  for (let x = xLo; x <= xHi; x++) grid.push(<line key={`v${x}`} x1={P(x, 0)[0]} y1={0} x2={P(x, 0)[0]} y2={H} style={{ stroke: COL.line }} />);
  for (let y = yLo; y <= yHi; y++) grid.push(<line key={`h${y}`} x1={0} y1={P(0, y)[1]} x2={W} y2={P(0, y)[1]} style={{ stroke: COL.line }} />);

  // A right-angle mark where e meets the line.
  let corner = null;
  if (en > 0.3 && Math.hypot(...p) > 0.3) {
    const k = 0.32;
    const eh: V = [e[0] / en, e[1] / en];
    const sg = xh >= 0 ? -1 : 1;
    const c1: V = [p[0] + sg * k * u[0], p[1] + sg * k * u[1]];
    const c2: V = [c1[0] + k * eh[0], c1[1] + k * eh[1]];
    const c3: V = [p[0] + k * eh[0], p[1] + k * eh[1]];
    corner = <polyline points={[c1, c2, c3].map((z) => P(...z).join(',')).join(' ')} style={{ fill: 'none', stroke: COL.danger, strokeWidth: 2 }} />;
  }

  const arrow = (v: V, color: string, width: number) => <line x1={OX} y1={OY} x2={P(...v)[0]} y2={P(...v)[1]} style={{ stroke: color, strokeWidth: width, strokeLinecap: 'round' }} />;
  const label = (v: V, text: string, color: string, dy = -10) => (
    <text x={P(...v)[0] + 14} y={P(...v)[1] + dy} style={{ fill: color, fontSize: 18, fontWeight: 900 }}>
      {text}
    </text>
  );

  const goals: Goal[] = [
    { id: 'near', text: 'Move your point q to where it is closest to b', met: Math.abs(t - xh) <= 0.005 + 1e-9 },
    { id: 'perp', text: 'Make b perpendicular to a: then p = 0', met: Math.abs(ab) < 1e-9 && Math.hypot(...b) > 0 },
    { id: 'on', text: 'Put b on the line: then nothing is left over, e = 0', met: en < 1e-9 && Math.hypot(...b) > 0 },
  ];

  return (
    <SandboxCard
      hint="Drag the tips of a and b; slide your point q along the line."
      actions={
        <Action
          onClick={() => {
            setA(A0);
            setB(B0);
            setT(T0);
          }}
        >
          Reset
        </Action>
      }
      figure={
        <Figure w={W} h={H} label="The projection p of the vector b onto the line through a, with the error e at a right angle" drag={drag}>
          {grid}
          <line x1={0} y1={OY} x2={W} y2={OY} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <line x1={OX} y1={0} x2={OX} y2={H} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <line x1={P(-20 * u[0], -20 * u[1])[0]} y1={P(-20 * u[0], -20 * u[1])[1]} x2={P(20 * u[0], 20 * u[1])[0]} y2={P(20 * u[0], 20 * u[1])[1]} style={{ stroke: COL.accent, strokeWidth: 2, strokeOpacity: 0.5 }} />
          <line x1={P(...q)[0]} y1={P(...q)[1]} x2={P(...b)[0]} y2={P(...b)[1]} style={{ stroke: COL.violet, strokeWidth: 2.5, strokeDasharray: '3 5', strokeLinecap: 'round' }} />
          {en > 1e-9 && <line x1={P(...p)[0]} y1={P(...p)[1]} x2={P(...b)[0]} y2={P(...b)[1]} style={{ stroke: COL.danger, strokeWidth: 3, strokeDasharray: '8 6' }} />}
          {corner}
          {arrow(p, COL.primary, 7)}
          {arrow(a, COL.accent, 4)}
          {arrow(b, COL.warn, 4)}
          {label(a, 'a', COL.accent)}
          {label(b, 'b', COL.warnInk)}
          {Math.hypot(...p) > 0.4 && label(p, 'p', COL.primaryInk, 26)}
          {en > 0.6 && (
            <text x={P((p[0] + b[0]) / 2, (p[1] + b[1]) / 2)[0] + 10} y={P((p[0] + b[0]) / 2, (p[1] + b[1]) / 2)[1]} style={{ fill: COL.danger, fontSize: 16, fontWeight: 900 }}>
              e
            </text>
          )}
          <Handle x={P(...q)[0]} y={P(...q)[1]} id="q" color={COL.violet} />
          <Handle x={P(...a)[0]} y={P(...a)[1]} id="a" color={COL.accent} />
          <Handle x={P(...b)[0]} y={P(...b)[1]} id="b" color={COL.warn} />
        </Figure>
      }
      sliders={<Slider id="projection-t" label="Your q = t·a" min={-3} max={5} step={0.01} value={t} onChange={setT} display={`t = ${num(t)}`} />}
      readout={
        <>
          <p className="font-mono text-sm">
            x̂ = a·b / a·a = {num(ab)} / {num(aa)} = <span className="text-[22px] font-black">{num(xh, 3)}</span>
          </p>
          <p className="font-mono text-sm">
            <span className="text-primary-ink">p</span> = x̂a = {vec(p)}
          </p>
          <p className="font-mono text-sm">
            <span className="text-danger">e</span> = b − p = {vec(e)}, and a·e = {num(dot(a, e))}
          </p>
          <p className="text-sm">
            <span className="text-[var(--c-violet)]">Your point q</span> is {num(qb)} from b. The closest point of the line, p, is ‖e‖ = {num(en)} from b.
          </p>
        </>
      }
      goals={goals}
    />
  );
}
