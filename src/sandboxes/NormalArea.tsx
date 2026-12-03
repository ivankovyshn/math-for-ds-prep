import { useEffect, useState } from 'react';
import { areaPath, Chip, clamp, COL, curvePath, Figure, Handle, num, Phi, SandboxCard, Slider, useDrag, useNarrow, useTween, type Goal } from './kit.tsx';

/** The area under the density of N(μ, σ²) between a and b, found by standardising (pr-03b). */
const START = { mu: 50, sigma: 10, a: 40, b: 60 };

export default function NormalArea() {
  const narrow = useNarrow();
  const tween = useTween();
  const [mu, setMu] = useState(START.mu);
  const [sigma, setSigma] = useState(START.sigma);
  const [a, setA] = useState(START.a);
  const [b, setB] = useState(START.b);
  // The σ values for which a and b sat exactly at μ ± 1σ.
  const [oneSigma, setOneSigma] = useState<number[]>([]);

  const W = narrow ? 360 : 520;
  const H = narrow ? 230 : 240;
  const BASE = H - 44;
  const X = (x: number) => (narrow ? 14 + x * 3.32 : 20 + x * 4.8);
  const Y = (y: number) => BASE - y * (narrow ? 2700 : 2900);
  const pdf = (x: number) => Math.exp(-((x - mu) ** 2) / (2 * sigma * sigma)) / (sigma * Math.sqrt(2 * Math.PI));

  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const z1 = (lo - mu) / sigma;
  const z2 = (hi - mu) / sigma;
  const pr = Phi(z2) - Phi(z1);
  const atOne = Math.abs(z1 + 1) < 1e-9 && Math.abs(z2 - 1) < 1e-9;

  useEffect(() => {
    if (atOne && !oneSigma.includes(sigma)) setOneSigma((s) => [...s, sigma]);
  }, [atOne, sigma, oneSigma]);

  const drag = useDrag(W, H, (key, x) => {
    const v = clamp(Math.round(((x - X(0)) / (X(1) - X(0))) * 2) / 2, 0, 100);
    if (key === 'a') setA(v);
    else setB(v);
  });
  const band = (k: number) => {
    const [a0, b0] = [a, b];
    const [a1, b1] = [mu - k * sigma, mu + k * sigma];
    tween(500, (t) => {
      setA(t === 1 ? a1 : a0 + (a1 - a0) * t);
      setB(t === 1 ? b1 : b0 + (b1 - b0) * t);
    });
  };

  const goals: Goal[] = [
    { id: 'p95', text: 'Shade 95% of the area with your own a and b (within 0.2%)', met: Math.abs(pr - 0.95) < 0.002 },
    { id: 'half', text: 'Shade exactly half of the area', met: Math.abs(pr - 0.5) < 0.003 },
    { id: 'same', text: 'Check that μ ± 1σ holds the same share for two different σ', met: oneSigma.length >= 2 },
  ];

  return (
    <SandboxCard
      hint="Drag a and b along the axis; change μ and σ."
      chips={
        <div className="flex flex-wrap gap-1.5">
          {[1, 2, 3].map((k) => (
            <Chip key={k} onClick={() => band(k)}>
              μ ± {k}σ
            </Chip>
          ))}
        </div>
      }
      figure={
        <Figure w={W} h={H} label="The normal density with the area between a and b shaded" drag={drag}>
          {Array.from({ length: 11 }, (_, i) => i * 10).map((x) => (
            <g key={x}>
              <line x1={X(x)} y1={8} x2={X(x)} y2={BASE} style={{ stroke: COL.line }} />
              <text x={X(x)} y={BASE + 34} textAnchor="middle" style={{ fill: COL.muted, fontSize: 12, fontWeight: 800 }}>
                {x}
              </text>
            </g>
          ))}
          <path d={areaPath(pdf, lo, hi, X, Y)} style={{ fill: COL.accent, fillOpacity: 0.35 }} />
          <line x1={0} y1={BASE} x2={W} y2={BASE} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <line x1={X(mu)} y1={Y(pdf(mu))} x2={X(mu)} y2={BASE} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeDasharray: '4 5' }} />
          <path d={curvePath(pdf, 0, 100, X, Y)} style={{ fill: 'none', stroke: COL.fg, strokeWidth: 3.5 }} />
          {(
            [
              ['a', a],
              ['b', b],
            ] as const
          ).map(([k, v]) => (
            <g key={k}>
              <line x1={X(v)} y1={Y(pdf(v))} x2={X(v)} y2={BASE} style={{ stroke: COL.accent, strokeWidth: 2.5 }} />
              <text x={X(v) + ((k === 'a') === a <= b ? -8 : 8)} y={BASE - 12} textAnchor={(k === 'a') === a <= b ? 'end' : 'start'} style={{ fill: COL.accent, fontSize: 14, fontWeight: 900 }}>
                {k}
              </text>
              <Handle x={X(v)} y={BASE} id={k} color={COL.accent} />
            </g>
          ))}
        </Figure>
      }
      sliders={
        <>
          <Slider id="normal-mu" label="Mean μ" min={40} max={60} step={1} value={mu} onChange={setMu} display={num(mu)} />
          <Slider id="normal-sigma" label="Spread σ" min={7} max={12.5} step={0.5} value={sigma} onChange={setSigma} display={num(sigma)} />
        </>
      }
      readout={
        <>
          <p className="font-mono text-sm">
            P({num(lo)} ≤ X ≤ {num(hi)}) = Φ({num(z2)}) − Φ({num(z1)})
          </p>
          <p className="font-mono text-sm">
            = <span className="text-[22px] font-black text-accent">{num(pr * 100, 1)}%</span> of the area
          </p>
          <p className="text-sm text-muted">
            z = (x − μ)/σ: the ends are {num(z1)}σ and {num(z2)}σ from the mean. Only these z-values decide the area.
          </p>
        </>
      }
      goals={goals}
    />
  );
}
