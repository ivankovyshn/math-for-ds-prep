import { useState } from 'react';
import { areaPath, Chip, clamp, COL, curvePath, Figure, Handle, num, Phi, Pill, SandboxCard, Slider, useDrag, useNarrow, type Goal } from './kit.tsx';

/** The p-value as a tail area of N(0, 1) under H₀, one- or two-sided, against a significance level α (st-04). */
const pdf = (z: number) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);
/** Critical values: reject H₀ when z lands beyond them. */
const CRIT = { two: { 0.05: 1.96, 0.01: 2.576 }, right: { 0.05: 1.645, 0.01: 2.326 } };
type Side = keyof typeof CRIT;
type Alpha = 0.05 | 0.01;
const pValue = (z: number, side: Side) => (side === 'two' ? 2 * (1 - Phi(Math.abs(z))) : 1 - Phi(z));

export default function PValue() {
  const narrow = useNarrow();
  const [side, setSide] = useState<Side>('two');
  const [alpha, setAlpha] = useState<Alpha>(0.05);
  const [z, setZ] = useState(1.5);

  const W = narrow ? 360 : 520;
  const H = narrow ? 230 : 240;
  const BASE = H - 44;
  const SX = narrow ? 40 : 58;
  const X = (v: number) => W / 2 + v * SX;
  const Y = (y: number) => BASE - y * (narrow ? 400 : 420);
  const END = W / 2 / SX;

  const p = pValue(z, side);
  const zc = CRIT[side][alpha];
  const reject = p <= alpha;
  const drag = useDrag(W, H, (_, x) => setZ(Math.round(clamp((x - W / 2) / SX, -4, 4) * 100) / 100));
  const tail = (from: number, to: number) => <path d={areaPath(pdf, from, to, X, Y, 80)} style={{ fill: COL.danger, fillOpacity: 0.45 }} />;
  const zone = (from: number, to: number) => <rect x={X(from)} y={BASE + 2} width={X(to) - X(from)} height={8} style={{ fill: COL.warn, fillOpacity: 0.7 }} />;

  const goals: Goal[] = [
    { id: 'p05', text: 'Find the z where the two-sided p-value is 0.05', met: side === 'two' && Math.abs(p - 0.05) < 0.002 },
    { id: 'between', text: 'Find a z that is significant right-sided but not two-sided, at α = 0.05', met: pValue(z, 'right') <= 0.05 && pValue(z, 'two') > 0.05 },
  ];

  return (
    <SandboxCard
      hint="Drag the observed z; switch between one- and two-sided tests."
      chips={
        <>
          <div className="flex flex-wrap gap-1.5">
            <Chip pressed={side === 'two'} onClick={() => setSide('two')}>
              Two-sided
            </Chip>
            <Chip pressed={side === 'right'} onClick={() => setSide('right')}>
              Right-sided
            </Chip>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {([0.05, 0.01] as Alpha[]).map((v) => (
              <Chip key={v} pressed={alpha === v} onClick={() => setAlpha(v)}>
                α = {v}
              </Chip>
            ))}
          </div>
        </>
      }
      figure={
        <Figure w={W} h={H} label="The standard normal distribution under H₀, with the p-value shaded as a tail area" drag={drag}>
          {zone(zc, END)}
          {side === 'two' && zone(-END, -zc)}
          {side === 'two' ? (
            <>
              {tail(Math.abs(z), END)}
              {tail(-END, -Math.abs(z))}
            </>
          ) : (
            tail(z, END)
          )}
          <line x1={0} y1={BASE} x2={W} y2={BASE} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <path d={curvePath(pdf, -END, END, X, Y)} style={{ fill: 'none', stroke: COL.fg, strokeWidth: 3.5 }} />
          {[-3, -2, -1, 0, 1, 2, 3].map((v) => (
            <text key={v} x={X(v)} y={BASE + 32} textAnchor="middle" style={{ fill: COL.muted, fontSize: 12, fontWeight: 800 }}>
              {num(v)}
            </text>
          ))}
          <text x={W - 8} y={BASE - 10} textAnchor="end" style={{ fill: COL.warnInk, fontSize: 12, fontWeight: 800 }}>
            reject H₀
          </text>
          <line x1={X(z)} y1={18} x2={X(z)} y2={BASE} style={{ stroke: COL.accent, strokeWidth: 2.5 }} />
          <text x={X(z)} y={13} textAnchor="middle" style={{ fill: COL.accent, fontSize: 13, fontWeight: 900 }}>
            z
          </text>
          <Handle x={X(z)} y={BASE} id="z" color={COL.accent} />
        </Figure>
      }
      sliders={<Slider id="p-value-z" label="Observed z" min={-4} max={4} step={0.01} value={z} onChange={setZ} display={num(z)} />}
      readout={
        <>
          <p className="font-mono text-sm">
            p = {side === 'two' ? 'P(|Z| ≥ |z|)' : 'P(Z ≥ z)'} = <span className="text-[22px] font-black">{num(p, 4)}</span>
          </p>
          <p>{reject ? <Pill tone="ok">p ≤ α: reject H₀ at α = {alpha}</Pill> : <Pill tone="mid">p &gt; α: do not reject H₀ at α = {alpha}</Pill>}</p>
          <p className="text-sm text-muted">
            <span className="text-danger">Red</span>: results at least as extreme as z, if H₀ is true. <span className="text-warn-ink">Yellow</span>: where z must land to reject, beyond {side === 'two' ? '±' : ''}
            {zc}.
          </p>
        </>
      }
      goals={goals}
    />
  );
}
