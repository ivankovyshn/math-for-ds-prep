import { useState } from 'react';
import { Action, Chip, clamp, COL, Figure, Handle, num, Pill, SandboxCard, Slider, useDrag, useNarrow, useTween, type Goal } from './kit.tsx';

/**
 * Gradient descent on the long, narrow bowl f(x, y) = x² + 8y². Along x a step multiplies the distance to the
 * minimum by 1 − 2η, along the steep y direction by 1 − 16η: the lecture's factor 1 − ηa with a = 2 and a = 16.
 * Momentum follows op-03: v ← βv + ∇f, then x ← x − ηv.
 */
const STEPS = 30;
const START: [number, number] = [-3.5, 1.5];
const f = (x: number, y: number) => x * x + 8 * y * y;
const LEVELS = [40, 30, 22, 15, 10, 6.5, 3.8, 1.9, 0.7];

/** Writes a small number as 8.6·10⁻⁴. */
function small(v: number): string {
  if (!Number.isFinite(v) || v > 1e6) return 'huge';
  if (v >= 0.001) return num(v, 3);
  const [m, e] = v.toExponential(1).split('e');
  return `${m}·10${[...e.replace('+', '')].map((c) => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)])).join('')}`;
}

export default function GradientDescent({ preset }: { preset: 'rate' | 'momentum' }) {
  const narrow = useNarrow();
  const tween = useTween();
  const [eta, setEta] = useState(preset === 'rate' ? 0.05 : 0.02);
  const [beta, setBeta] = useState(0.5);
  const [withMomentum, setWithMomentum] = useState(preset === 'momentum');
  const [start, setStart] = useState<[number, number]>(START);
  // During "Roll the ball": how many steps are drawn so far; null draws the whole path.
  const [shown, setShown] = useState<number | null>(null);

  const W = narrow ? 360 : 520;
  const H = narrow ? 240 : 270;
  const S = narrow ? 38 : 52;
  const OX = W / 2;
  const OY = H / 2;
  const P = (x: number, y: number): [number, number] => [OX + x * S, OY - y * S];
  const drag = useDrag(W, H, (_, px, py) => {
    setShown(null);
    setStart([clamp((px - OX) / S, -(W / 2 / S - 0.2), W / 2 / S - 0.2), clamp((OY - py) / S, -(H / 2 / S - 0.2), H / 2 / S - 0.2)]);
  });

  const b = withMomentum ? beta : 0;
  const path: [number, number][] = [start];
  let vx = 0;
  let vy = 0;
  for (let i = 0; i < STEPS; i++) {
    const [x, y] = path[i];
    vx = b * vx + 2 * x;
    vy = b * vy + 16 * y;
    path.push([x - eta * vx, y - eta * vy]);
  }
  const fs = path.map(([x, y]) => f(x, y));
  const last = fs[STEPS];
  let flips = 0;
  for (let i = 1; i <= STEPS; i++) if (Math.sign(path[i][1]) !== Math.sign(path[i - 1][1]) && Math.abs(path[i][1]) > 1e-9) flips++;
  const diverges = !(last < fs[0]);
  const zigzags = !diverges && flips > 2;

  const upto = shown ?? STEPS;
  const far = (v: number) => clamp(v, -3000, 3000).toFixed(1);
  const drawn = path.slice(0, upto + 1);
  const roll = () => {
    setShown(0);
    tween(2200, (t) => setShown(Math.round(t * STEPS)), () => setShown(null));
  };
  const change = (set: (v: number) => void) => (v: number) => {
    setShown(null);
    set(v);
  };

  // Spark line of f per step on a log scale, with the 0.001 mark of the goals.
  const lg = (v: number) => clamp(Math.log10(Math.max(v, 1e-12)), -6, 3);
  const sy = (v: number) => 6 + ((3 - lg(v)) / 9) * 58;

  const goals: Goal[] =
    preset === 'rate'
      ? [
          { id: 'one', text: 'Make y reach the bottom in a single step: 1 − 16η = 0', met: Math.abs(eta - 0.0625) < 1e-9 },
          { id: 'edge', text: 'Find the smallest η that diverges', met: diverges && Math.abs(eta - 0.1275) < 1e-9 },
          { id: 'fast', text: `Get f below 0.001 in ${STEPS} steps`, met: last < 0.001 },
        ]
      : [
          { id: 'mom', text: 'Keep η = 0.02 and find a β that gets f below 0.001', met: withMomentum && Math.abs(eta - 0.02) < 1e-9 && last < 0.001 },
          { id: 'plain', text: 'Switch momentum off at η = 0.02 and see how far plain descent gets', met: !withMomentum && Math.abs(eta - 0.02) < 1e-9 },
          { id: 'over', text: 'Push β to 0.9 or more and watch the ball overshoot', met: withMomentum && beta >= 0.9 - 1e-9 && flips > 4 },
        ];

  return (
    <SandboxCard
      hint="Set the learning rate, roll the ball, or drag the start point."
      actions={
        <>
          <Action onClick={roll}>Roll the ball</Action>
          <Action
            onClick={() => {
              setShown(null);
              setStart(START);
              setEta(preset === 'rate' ? 0.05 : 0.02);
              setBeta(0.5);
            }}
          >
            Reset
          </Action>
        </>
      }
      chips={
        preset === 'rate' ? (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['Too small', 0.02],
                ['Good', 0.06],
                ['Too large', 0.135],
              ] as const
            ).map(([label, v]) => (
              <Chip key={label} pressed={Math.abs(eta - v) < 1e-9} onClick={change(setEta).bind(null, v)}>
                {label}
              </Chip>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            <Chip pressed={!withMomentum} onClick={() => (setShown(null), setWithMomentum(false))}>
              Plain
            </Chip>
            <Chip pressed={withMomentum} onClick={() => (setShown(null), setWithMomentum(true))}>
              Momentum
            </Chip>
          </div>
        )
      }
      figure={
        <Figure w={W} h={H} label="The path of gradient descent on the level curves of a long, narrow bowl" drag={drag}>
          {LEVELS.map((c, i) => (
            <ellipse key={c} cx={OX} cy={OY} rx={Math.sqrt(c) * S} ry={Math.sqrt(c / 8) * S} style={{ fill: COL.accent, fillOpacity: 0.05 + i * 0.03, stroke: COL.accent, strokeOpacity: 0.35 }} />
          ))}
          <path d={`M${OX - 8} ${OY}h16M${OX} ${OY - 8}v16`} style={{ stroke: COL.fg, strokeWidth: 2.5 }} />
          <polyline points={drawn.map(([x, y]) => P(x, y).map(far).join(',')).join(' ')} style={{ fill: 'none', stroke: COL.danger, strokeWidth: 2.5, strokeLinejoin: 'round' }} />
          {drawn.slice(1).map(([x, y], i) => {
            const [px, py] = P(x, y);
            return Math.abs(px) < 900 && Math.abs(py) < 900 ? <circle key={i} cx={px} cy={py} r={3.5} style={{ fill: COL.danger }} /> : null;
          })}
          {shown !== null && <circle cx={far(P(...path[upto])[0])} cy={far(P(...path[upto])[1])} r={11} style={{ fill: COL.warn, stroke: COL.bg, strokeWidth: 3 }} />}
          <Handle x={P(...start)[0]} y={P(...start)[1]} id="start" color={COL.danger} />
        </Figure>
      }
      sliders={
        <>
          <Slider id={`gd-${preset}-eta`} label="Learning rate η" min={0.01} max={0.14} step={0.0025} value={eta} onChange={change(setEta)} display={num(eta, 4)} />
          {withMomentum && <Slider id={`gd-${preset}-beta`} label="Momentum β" min={0} max={0.95} step={0.05} value={beta} onChange={change(setBeta)} display={beta.toFixed(2)} />}
        </>
      }
      readout={
        <>
          <p>{diverges ? <Pill tone="bad">Diverges</Pill> : zigzags ? <Pill tone="mid">Zigzags, but gets there</Pill> : <Pill tone="ok">Rolls straight down</Pill>}</p>
          <p className="font-mono text-sm">
            f after {STEPS} steps = <span className="text-[22px] font-black">{small(last)}</span>
          </p>
          <svg viewBox="0 0 260 70" className="block w-full max-w-[340px]" aria-label="f after each step, on a log scale">
            <line x1={4} y1={sy(0.001)} x2={256} y2={sy(0.001)} style={{ stroke: COL.muted, strokeDasharray: '3 4' }} />
            <text x={256} y={sy(0.001) - 4} textAnchor="end" style={{ fill: COL.muted, fontSize: 10, fontWeight: 700 }}>
              0.001
            </text>
            <polyline points={fs.map((v, i) => `${(4 + (i / STEPS) * 252).toFixed(1)},${sy(v).toFixed(1)}`).join(' ')} style={{ fill: 'none', stroke: COL.violet, strokeWidth: 2.5 }} />
          </svg>
          <p className="text-sm text-muted">
            {withMomentum
              ? `Along the valley the step builds up to η/(1 − β) = ${num(eta / (1 - beta), 3)}.`
              : `Each step multiplies x by 1 − 2η = ${num(1 - 2 * eta, 3)} and y by 1 − 16η = ${num(1 - 16 * eta, 3)}.`}
          </p>
        </>
      }
      goals={goals}
    />
  );
}
