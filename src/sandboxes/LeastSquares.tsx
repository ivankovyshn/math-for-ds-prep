import { useState } from 'react';
import { Action, Chip, clamp, COL, Figure, Handle, gauss, num, rng, SandboxCard, Slider, useDrag, useNarrow, type Goal } from './kit.tsx';

/**
 * Least squares (st-05): every residual eᵢ = yᵢ − ŷᵢ drawn as a square, so the sum of squares is a total area. Your own
 * line turns about the point of means (x̄, ȳ), where the least-squares line always passes.
 */
type Pt = [number, number];
const XS = [0.8, 1.7, 2.5, 3.3, 4.1, 5.0, 5.8, 6.6, 7.5, 8.3, 9.2];
const start = (): Pt[] => {
  const r = rng(11);
  return XS.map((x) => [x, Math.round(clamp(0.8 + 0.34 * x + gauss(r) * 0.7, 0.2, 5.2) * 20) / 20]);
};
const signed = (v: number) => `${v < 0 ? '−' : '+'} ${num(Math.abs(v))}`;

export default function LeastSquares() {
  const narrow = useNarrow();
  const [pts, setPts] = useState<Pt[]>(start);
  const [own, setOwn] = useState(false);
  const [slope, setSlope] = useState(0);

  const W = narrow ? 340 : 520;
  const H = narrow ? 200 : 280;
  const U = narrow ? 30 : 44;
  const X0 = narrow ? 18 : 40;
  const Y0 = narrow ? 184 : 256;
  const X = (x: number) => X0 + x * U;
  const Y = (y: number) => Y0 - y * U;
  const xEnd = (W - X0) / U;
  const yTop = Y0 / U - 0.15;

  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p[0], 0) / n;
  const my = pts.reduce((s, p) => s + p[1], 0) / n;
  const sxx = pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  const sxy = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0);
  const b1 = sxx ? sxy / sxx : 0;
  const b0 = my - b1 * mx;
  const sse = (m: number, c: number) => pts.reduce((s, p) => s + (p[1] - (c + m * p[0])) ** 2, 0);
  const best = sse(b1, b0);
  const m = own ? slope : b1;
  const c = own ? my - slope * mx : b0;
  const cur = sse(m, c);

  const drag = useDrag(W, H, (key, x, y) => {
    const i = Number(key);
    const p: Pt = [Math.round(clamp((x - X0) / U, 0, xEnd - 0.3) * 20) / 20, Math.round(clamp((Y0 - y) / U, 0, yTop) * 20) / 20];
    setPts((all) => all.map((q, j) => (j === i ? p : q)));
  });
  const lineAt = (mm: number, cc: number) => ({ x1: X(-0.5), y1: Y(cc - 0.5 * mm), x2: X(xEnd), y2: Y(cc + xEnd * mm) });

  const goals: Goal[] = [
    { id: 'close', text: 'Turn your own line to within 1% of the least-squares sum of squares', met: own && cur <= best * 1.01 },
    { id: 'neg', text: 'Drag points until the least-squares line slopes down', met: b1 < 0 },
  ];

  return (
    <SandboxCard
      hint="Drag the points, or switch to your own line and turn it."
      actions={
        <>
          <Action onClick={() => setPts((all) => (all.length < 14 ? [...all, [9.6, 0.3]] : all))}>Add an outlier</Action>
          <Action onClick={() => setPts(start())}>Reset</Action>
        </>
      }
      chips={
        <div className="flex flex-wrap gap-1.5">
          <Chip pressed={!own} onClick={() => setOwn(false)}>
            Least-squares line
          </Chip>
          <Chip pressed={own} onClick={() => setOwn(true)}>
            Your line
          </Chip>
        </div>
      }
      figure={
        <Figure w={W} h={H} label="A scatter plot with a line, and each squared residual drawn as a square" drag={drag}>
          {Array.from({ length: Math.floor(xEnd) + 1 }, (_, x) => (
            <line key={`v${x}`} x1={X(x)} y1={4} x2={X(x)} y2={Y0} style={{ stroke: COL.line }} />
          ))}
          {Array.from({ length: Math.floor(yTop) + 1 }, (_, y) => (
            <line key={`h${y}`} x1={X0} y1={Y(y)} x2={W} y2={Y(y)} style={{ stroke: COL.line }} />
          ))}
          {pts.map(([x, y], i) => {
            const fit = c + m * x;
            const side = Math.abs(y - fit) * U;
            return (
              <g key={i}>
                <rect x={X(x)} y={Math.min(Y(y), Y(fit))} width={side} height={side} style={{ fill: COL.warn, fillOpacity: 0.2, stroke: COL.warn, strokeOpacity: 0.7, strokeWidth: 1.2 }} />
                <line x1={X(x)} y1={Y(y)} x2={X(x)} y2={Y(fit)} style={{ stroke: COL.warn, strokeWidth: 2 }} />
              </g>
            );
          })}
          {own && <line {...lineAt(b1, b0)} style={{ stroke: COL.accent, strokeWidth: 2, strokeDasharray: '7 6', strokeOpacity: 0.8 }} />}
          <line {...lineAt(m, c)} style={{ stroke: own ? COL.violet : COL.accent, strokeWidth: 3.5 }} />
          <path d={`M${X(mx) - 7} ${Y(my) - 7}l14 14m0 -14l-14 14`} style={{ stroke: COL.fg, strokeWidth: 2.5 }} />
          {pts.map(([x, y], i) => (
            <Handle key={i} x={X(x)} y={Y(y)} id={String(i)} color={COL.fg} />
          ))}
        </Figure>
      }
      sliders={own && <Slider id="least-squares-slope" label="Your slope" min={-1} max={1.5} step={0.01} value={slope} onChange={setSlope} display={num(slope)} />}
      readout={
        <>
          <p className="font-mono text-sm">
            ŷ = {num(c)} {signed(m)}·x
          </p>
          <p className="font-mono text-sm">
            <span className="text-warn-ink">Total area of the squares</span>: Σ eᵢ² = <span className="text-[22px] font-black">{num(cur)}</span>
          </p>
          {own ? (
            <p className="text-sm text-muted">
              Least squares: {num(best)}. Yours is {num((cur / best - 1) * 100, 1)}% larger. Your line turns about the point of means ✕ = (x̄, ȳ).
            </p>
          ) : (
            <p className="text-sm text-muted">No other line has a smaller total area. It passes through the point of means ✕ = (x̄, ȳ).</p>
          )}
        </>
      }
      goals={goals}
    />
  );
}
