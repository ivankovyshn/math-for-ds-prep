import { useState } from 'react';
import { Action, Chip, clamp, COL, factor, Figure, Handle, num, SandboxCard, Slider, useDrag, useNarrow, useTween, type Goal } from './kit.tsx';

/** A 2 × 2 matrix as [a, b, c, d] = rows (a b) and (c d): its columns (a, c) and (b, d) are where e₁ and e₂ land. */
type M = [number, number, number, number];

const SHEAR: M = [1, 1, 0, 1];
const ROTATE: M = [0, -1, 1, 0];
const STRETCH: M = [1.5, 0, 0, 1.5];

/** Where each lesson starts, which buttons it offers and what it asks for. */
const PRESETS = {
  /** la-03: the matrix of the lecture's figure; the goals are about columns as images of e₁ and e₂. */
  grid: { start: [2, -1, 1, 1] as M, chips: [['Shear', SHEAR], ['Rotate 90°', ROTATE], ['Stretch', STRETCH]] as const },
  /** la-04: det A = 5. */
  det: { start: [3, 1, 1, 2] as M, chips: [['Shear', SHEAR], ['Rotate 90°', ROTATE], ['Stretch', STRETCH]] as const },
  /** la-07: a symmetric matrix with eigenvalues 3 and 1; no rotation button, since one goal asks for it. */
  eigen: { start: [2, 1, 1, 2] as M, chips: [['Shear', SHEAR], ['Stretch', STRETCH]] as const },
};

/** The letter F inside the unit square: it shows at a glance when the plane is mirrored. */
const F_SHAPE = [[0.22, 0.12], [0.42, 0.12], [0.42, 0.44], [0.66, 0.44], [0.66, 0.6], [0.42, 0.6], [0.42, 0.72], [0.8, 0.72], [0.8, 0.88], [0.22, 0.88]];

const same = (m: M, n: M) => m.every((v, i) => Math.abs(v - n[i]) < 1e-9);

/** Real eigenvalues with a direction for each; null when they are complex. */
function eigen([a, b, c, d]: M) {
  const tr = a + d;
  const det = a * d - b * c;
  const disc = tr * tr - 4 * det;
  if (disc < -1e-9) return null;
  const r = Math.sqrt(Math.max(disc, 0));
  const values = disc < 1e-9 ? [tr / 2] : [(tr + r) / 2, (tr - r) / 2];
  const dirs = values.map((l) => (Math.abs(b) > 1e-9 ? [b, l - a] : Math.abs(c) > 1e-9 ? [l - d, c] : Math.abs(l - a) < 1e-9 ? [1, 0] : [0, 1]));
  return { values, dirs };
}

export default function LinearMap({ preset }: { preset: keyof typeof PRESETS }) {
  const P0 = PRESETS[preset];
  const narrow = useNarrow();
  const tween = useTween();
  const [A, setA] = useState<M>(P0.start);
  const [t, setT] = useState(1);

  const W = narrow ? 340 : 520;
  const H = narrow ? 340 : 300;
  const U = narrow ? 42 : 46;
  const OX = W / 2;
  const OY = H / 2 + (narrow ? 20 : 10);
  const P = (x: number, y: number): [number, number] => [OX + x * U, OY - y * U];

  const apply = (m: M) => {
    setA(m);
    setT(0);
    tween(1000, setT);
  };
  const drag = useDrag(W, H, (key, x, y) => {
    setT(1);
    const gx = clamp(Math.round(((x - OX) / U) * 2) / 2, -Math.floor(W / 2 / U), Math.floor(W / 2 / U));
    const gy = clamp(Math.round(((OY - y) / U) * 2) / 2, -3, 3);
    setA((m) => (key === 'i' ? [gx, m[1], gy, m[3]] : [m[0], gx, m[2], gy]));
  });

  // What is drawn: the identity blended into A by t, so that a chosen matrix slides onto the plane.
  const [a, b, c, d]: M = [1 + (A[0] - 1) * t, A[1] * t, A[2] * t, 1 + (A[3] - 1) * t];
  const shown: M = [a, b, c, d];
  const T = (x: number, y: number) => P(a * x + b * y, c * x + d * y);
  const det = a * d - b * c;
  const eig = eigen(shown);
  const scalar = Math.abs(a - d) < 1e-9 && Math.abs(b) < 1e-9 && Math.abs(c) < 1e-9;
  const full = t === 1;

  const span = Math.ceil(Math.max(W, H) / U);
  const grid = [];
  for (let k = -span; k <= span; k++) {
    grid.push(<line key={`v${k}`} x1={P(k, -span)[0]} y1={P(k, -span)[1]} x2={P(k, span)[0]} y2={P(k, span)[1]} style={{ stroke: COL.line, strokeWidth: 1 }} />);
    grid.push(<line key={`h${k}`} x1={P(-span, k)[0]} y1={P(-span, k)[1]} x2={P(span, k)[0]} y2={P(span, k)[1]} style={{ stroke: COL.line, strokeWidth: 1 }} />);
  }
  const moved = [];
  for (let k = -14; k <= 14; k++) {
    const st = { stroke: COL.accent, strokeOpacity: k === 0 ? 0.9 : 0.4, strokeWidth: k === 0 ? 2 : 1.2 };
    moved.push(<line key={`v${k}`} x1={T(k, -14)[0]} y1={T(k, -14)[1]} x2={T(k, 14)[0]} y2={T(k, 14)[1]} style={st} />);
    moved.push(<line key={`h${k}`} x1={T(-14, k)[0]} y1={T(-14, k)[1]} x2={T(14, k)[0]} y2={T(14, k)[1]} style={st} />);
  }

  const vector = (x: number, y: number, color: string, label: string, id: string, ink = color) => {
    const [ex, ey] = P(x, y);
    const n = Math.hypot(x, y) || 1;
    const [lx, ly] = P(x + (x / n) * 0.45, y + (y / n) * 0.45);
    return (
      <g key={id}>
        <line x1={OX} y1={OY} x2={ex} y2={ey} style={{ stroke: color, strokeWidth: 5, strokeLinecap: 'round' }} />
        <text x={lx} y={ly + 6} textAnchor="middle" style={{ fill: ink, fontSize: 18, fontWeight: 900 }}>
          {label}
        </text>
        <Handle x={ex} y={ey} id={id} color={color} />
      </g>
    );
  };

  const goals: Goal[] =
    preset === 'grid'
      ? [
          { id: 'build', text: 'Build the matrix that sends e₁ to (1, 2) and e₂ to (−2, 1)', met: full && same(A, [1, -2, 2, 1]) },
          { id: 'flat', text: 'Squash the plane onto a line: det A = 0', met: full && Math.abs(det) < 1e-9 },
          { id: 'flip', text: 'Mirror the F', met: full && det < -1e-9 },
        ]
      : preset === 'det'
        ? [
            { id: 'flat', text: 'Squash the plane onto a line: det A = 0', met: full && Math.abs(det) < 1e-9 },
            { id: 'flip', text: 'Mirror the F: det A < 0', met: full && det < -1e-9 },
            { id: 'six', text: 'Make every area 6 times larger: det A = 6', met: full && Math.abs(det - 6) < 1e-9 },
          ]
        : [
            { id: 'none', text: 'Find a matrix with no real eigenvectors: no dashed lines', met: full && !eig },
            { id: 'neg', text: 'Give A a negative eigenvalue: its line is flipped through 0', met: full && !!eig && Math.min(...eig.values) < -1e-9 },
            { id: 'axes', text: 'Make the dashed lines lie along the axes', met: full && !scalar && Math.abs(b) < 1e-9 && Math.abs(c) < 1e-9 },
          ];

  const area =
    Math.abs(det) < 1e-9
      ? 'Area 0: the whole plane is squashed onto a line.'
      : det < 0
        ? `Every area grows ×${num(-det)}, and the plane is mirrored: look at the F.`
        : `Every area is multiplied by ${num(det)}.`;

  return (
    <SandboxCard
      hint="Pick a matrix, slide it on, or drag the tips of e₁ and e₂."
      actions={<Action onClick={() => apply(P0.start)}>Reset</Action>}
      chips={P0.chips.map(([label, m]) => (
        <Chip key={label} onClick={() => apply(m)}>
          {label}
        </Chip>
      ))}
      figure={
        <Figure w={W} h={H} label="The plane, the unit square and the letter F moved by a 2 by 2 matrix" drag={drag}>
          {grid}
          {moved}
          {eig &&
            !scalar &&
            eig.dirs.map(([vx, vy], i) => {
              const n = Math.hypot(vx, vy);
              if (n < 1e-9) return null;
              const [x1, y1] = P((-9 * vx) / n, (-9 * vy) / n);
              const [x2, y2] = P((9 * vx) / n, (9 * vy) / n);
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} style={{ stroke: COL.violet, strokeWidth: 3, strokeDasharray: '9 7' }} />;
            })}
          <polygon points={[[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => T(x, y).join(',')).join(' ')} style={{ fill: COL.warn, fillOpacity: 0.2, stroke: COL.warn, strokeWidth: 2, strokeLinejoin: 'round' }} />
          <polygon points={F_SHAPE.map(([x, y]) => T(x, y).join(',')).join(' ')} style={{ fill: COL.warn, stroke: COL.warn, strokeLinejoin: 'round' }} />
          {vector(a, c, COL.danger, 'e₁', 'i')}
          {vector(b, d, COL.primary, 'e₂', 'j', COL.primaryInk)}
        </Figure>
      }
      sliders={<Slider id={`linear-map-${preset}-t`} label="Apply A" min={0} max={1} step={0.01} value={t} onChange={setT} display={`${Math.round(t * 100)}%`} />}
      readout={
        <>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-mono text-sm">A =</span>
            <span className="inline-grid grid-cols-2 gap-x-3.5 rounded-md border-x-2 border-muted px-2 text-right font-mono text-[15px] leading-normal">
              <span className="text-danger">{num(a)}</span>
              <span className="text-primary-ink">{num(b)}</span>
              <span className="text-danger">{num(c)}</span>
              <span className="text-primary-ink">{num(d)}</span>
            </span>
            <span className="font-mono text-sm">
              det A = {factor(a)}·{factor(d)} − {factor(b)}·{factor(c)} = {num(det)}
            </span>
          </p>
          <p>{area}</p>
          <p>
            {scalar ? (
              `Every direction keeps its line: λ = ${num(a)}.`
            ) : !eig ? (
              'No real eigenvalues: every direction turns.'
            ) : (
              <>
                <span className="text-[var(--c-violet)]">Dashed lines</span> keep their direction: λ = {eig.values.map((l) => num(l)).join(' and ')}.
              </>
            )}
          </p>
        </>
      }
      goals={goals}
    />
  );
}
