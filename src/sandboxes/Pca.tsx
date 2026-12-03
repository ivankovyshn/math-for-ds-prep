import { useMemo, useState } from 'react';
import { Chip, clamp, COL, curvePath, Figure, Handle, gauss, num, rng, SandboxCard, Slider, useDrag, useNarrow, useTween, type Goal } from './kit.tsx';

/**
 * PCA by hand (la-12): a cloud of centred points, a direction u at angle θ, and the variance of the points' shadows
 * on u, uᵀCu. The first cloud has exactly the covariance matrix of the lecture's example, C = (5 2; 2 2).
 */
type C2 = [number, number, number];
const EXAMPLE: C2 = [5, 2, 2];
const N = 120;

/** N points whose sample covariance is exactly C = (sxx sxy; sxy syy). */
function cloud(seed: number, [sxx, sxy, syy]: C2): [number, number][] {
  const r = rng(seed);
  let pts: [number, number][] = Array.from({ length: N }, () => [gauss(r), gauss(r)]);
  const mean = (k: 0 | 1) => pts.reduce((s, p) => s + p[k], 0) / N;
  const [mx, my] = [mean(0), mean(1)];
  pts = pts.map(([x, y]) => [x - mx, y - my]);
  const cov = (i: 0 | 1, j: 0 | 1) => pts.reduce((s, p) => s + p[i] * p[j], 0) / (N - 1);
  // Whiten with the Cholesky factor of the sample covariance, then colour with the factor of C.
  const l11 = Math.sqrt(cov(0, 0));
  const l21 = cov(0, 1) / l11;
  const l22 = Math.sqrt(cov(1, 1) - l21 * l21);
  const c11 = Math.sqrt(sxx);
  const c21 = sxy / c11;
  const c22 = Math.sqrt(syy - c21 * c21);
  return pts.map(([x, y]) => {
    const z1 = x / l11;
    const z2 = (y - l21 * z1) / l22;
    return [c11 * z1, c21 * z1 + c22 * z2];
  });
}

/** A random covariance with a clear long axis: eigenvalues λ₁ in [3, 6] and λ₂ in [0.3, 1.5], at a random angle. */
function randomCov(): C2 {
  const t = Math.random() * Math.PI;
  const l1 = 3 + Math.random() * 3;
  const l2 = 0.3 + Math.random() * 1.2;
  const [c, s] = [Math.cos(t), Math.sin(t)];
  return [l1 * c * c + l2 * s * s, (l1 - l2) * c * s, l1 * s * s + l2 * c * c];
}

/** The angle between two directions, in degrees from 0 to 90. */
const apart = (x: number, y: number) => {
  const z = (((x - y) % 180) + 180) % 180;
  return Math.min(z, 180 - z);
};

export default function Pca() {
  const narrow = useNarrow();
  const tween = useTween();
  const [cov, setCov] = useState<C2>(EXAMPLE);
  const [seed, setSeed] = useState(7);
  const [deg, setDeg] = useState(0);
  const [byHand, setByHand] = useState(false);
  const pts = useMemo(() => cloud(seed, cov), [seed, cov]);

  const [sxx, sxy, syy] = cov;
  const varAt = (d: number) => {
    const t = (d * Math.PI) / 180;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    return sxx * c * c + 2 * sxy * c * s + syy * s * s;
  };
  const th1 = ((((0.5 * Math.atan2(2 * sxy, sxx - syy) * 180) / Math.PI) % 180) + 180) % 180;
  const l1 = varAt(th1);
  const l2 = varAt(th1 + 90);
  const total = sxx + syy;
  const vu = varAt(deg);
  const t = (deg * Math.PI) / 180;
  const u: [number, number] = [Math.cos(t), Math.sin(t)];

  // The cloud on the left (on top on a phone), the variance for every angle on the right (below).
  const W = narrow ? 340 : 520;
  const H = narrow ? 380 : 280;
  const CW = narrow ? 340 : 350;
  const CH = narrow ? 250 : 280;
  const U = narrow ? 22 : 24;
  const OX = CW / 2;
  const OY = CH / 2;
  const P = (x: number, y: number): [number, number] => [OX + x * U, OY - y * U];
  const box = narrow ? { x: 8, y: 258, w: 324, h: 116 } : { x: 358, y: 10, w: 154, h: 260 };
  const gx0 = box.x + 16;
  const gw = box.w - 32;
  const gy0 = box.y + 28;
  const gh = box.h - 52;
  const GX = (d: number) => gx0 + (d / 180) * gw;
  const GY = (v: number) => gy0 + gh - (v / (l1 * 1.08)) * gh;

  const turn = (d: number) => {
    setByHand(true);
    setDeg(d);
  };
  const drag = useDrag(W, H, (_, x, y) => {
    let d = Math.round((Math.atan2(OY - y, x - OX) * 180) / Math.PI);
    d = ((d % 180) + 180) % 180;
    turn(clamp(d, 0, 179));
  });
  const snap = (to: number) => {
    setByHand(false);
    const from = deg;
    const end = Math.round(to) % 180;
    tween(600, (k) => setDeg(Math.round(from + (end - from) * k)));
  };

  const sd = Math.sqrt(vu);
  /** The point k units along u. */
  const at = (k: number) => P(k * u[0], k * u[1]);
  const tip = at(narrow ? 4.5 : 5);
  const share = vu / total;
  const goals: Goal[] = [
    { id: 'max', text: 'Turn u by hand to the direction of largest variance (within 2°)', met: byHand && apart(deg, th1) <= 2 },
    { id: 'min', text: 'Now find the direction of least variance', met: byHand && apart(deg, th1 + 90) <= 2 },
    { id: 'half', text: 'Find a direction that keeps exactly half of the total variance', met: Math.abs(share - 0.5) <= 0.01 },
  ];

  return (
    <SandboxCard
      hint="Turn the direction u: drag its end or use the slider. The chart tracks the variance along u."
      chips={
        <div className="flex flex-wrap gap-1.5">
          <Chip onClick={() => snap(th1)}>Snap to PC1</Chip>
          <Chip onClick={() => snap(th1 + 90)}>Snap to PC2</Chip>
          <Chip
            onClick={() => {
              setByHand(false);
              setCov(randomCov());
              setSeed(1 + Math.floor(Math.random() * 1e6));
            }}
          >
            New cloud
          </Chip>
        </div>
      }
      figure={
        <Figure w={W} h={H} label="A cloud of points and their shadows on a direction u, with the variance along u for every angle" drag={drag}>
          <clipPath id="pca-clip">
            <rect x={0} y={0} width={CW} height={CH} />
          </clipPath>
          <g clipPath="url(#pca-clip)">
            {Array.from({ length: 17 }, (_, i) => i - 8).map((k) => (
              <g key={k}>
                <line x1={P(k, -8)[0]} y1={0} x2={P(k, 8)[0]} y2={CH} style={{ stroke: COL.line }} />
                <line x1={0} y1={P(0, k)[1]} x2={CW} y2={P(0, k)[1]} style={{ stroke: COL.line }} />
              </g>
            ))}
            <line x1={at(-2 * sd)[0]} y1={at(-2 * sd)[1]} x2={at(2 * sd)[0]} y2={at(2 * sd)[1]} style={{ stroke: COL.accent, strokeOpacity: 0.28, strokeWidth: 16, strokeLinecap: 'round' }} />
            <line x1={at(-12)[0]} y1={at(-12)[1]} x2={at(12)[0]} y2={at(12)[1]} style={{ stroke: COL.accent, strokeWidth: 2.5 }} />
            {pts.map(([x, y], i) => {
              const k = x * u[0] + y * u[1];
              return <line key={i} x1={P(x, y)[0]} y1={P(x, y)[1]} x2={at(k)[0]} y2={at(k)[1]} style={{ stroke: COL.muted, strokeOpacity: 0.25 }} />;
            })}
            {pts.map(([x, y], i) => (
              <circle key={i} cx={P(x, y)[0]} cy={P(x, y)[1]} r={3} style={{ fill: COL.fg, fillOpacity: 0.8 }} />
            ))}
            {pts.map(([x, y], i) => {
              const k = x * u[0] + y * u[1];
              return <circle key={i} cx={at(k)[0]} cy={at(k)[1]} r={2.5} style={{ fill: COL.violet }} />;
            })}
            <text x={tip[0] + (u[0] >= 0 ? 14 : -14)} y={tip[1] - 12} textAnchor={u[0] >= 0 ? 'start' : 'end'} style={{ fill: COL.accent, fontSize: 18, fontWeight: 900 }}>
              u
            </text>
            <Handle x={tip[0]} y={tip[1]} id="u" color={COL.accent} />
          </g>
          <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={12} style={{ fill: COL.surface2 }} />
          <text x={box.x + box.w / 2} y={box.y + 18} textAnchor="middle" style={{ fill: COL.muted, fontSize: 11, fontWeight: 800 }}>
            variance along u
          </text>
          <line x1={gx0} y1={gy0 + gh} x2={gx0 + gw} y2={gy0 + gh} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <path d={curvePath(varAt, 0, 180, GX, GY, 180)} style={{ fill: 'none', stroke: COL.accent, strokeWidth: 3 }} />
          <line x1={GX(deg)} y1={gy0} x2={GX(deg)} y2={gy0 + gh} style={{ stroke: COL.violet, strokeWidth: 2, strokeDasharray: '4 4' }} />
          <circle cx={GX(deg)} cy={GY(vu)} r={6} style={{ fill: COL.violet, stroke: COL.bg, strokeWidth: 2 }} />
          <text x={gx0} y={gy0 + gh + 16} style={{ fill: COL.muted, fontSize: 11, fontWeight: 800 }}>
            0°
          </text>
          <text x={gx0 + gw} y={gy0 + gh + 16} textAnchor="end" style={{ fill: COL.muted, fontSize: 11, fontWeight: 800 }}>
            180°
          </text>
        </Figure>
      }
      sliders={<Slider id="pca-theta" label="Direction θ" min={0} max={179} step={1} value={deg} onChange={turn} display={`${deg}°`} />}
      readout={
        <>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-mono text-sm">C =</span>
            <span className="inline-grid grid-cols-2 gap-x-3.5 rounded-md border-x-2 border-muted px-2 text-right font-mono text-[15px] leading-normal">
              <span>{num(sxx)}</span>
              <span>{num(sxy)}</span>
              <span>{num(sxy)}</span>
              <span>{num(syy)}</span>
            </span>
            <span className="font-mono text-sm">total variance tr C = {num(total)}</span>
          </p>
          <p className="font-mono text-sm">
            variance along u = uᵀCu = <span className="text-[22px] font-black text-[var(--c-violet)]">{num(vu)}</span>
          </p>
          <p className="text-sm">
            u keeps {Math.round(share * 100)}% of the total variance.{' '}
            {apart(deg, th1) <= 2 ? `This is PC1: λ₁ = ${num(l1)}.` : apart(deg, th1 + 90) <= 2 ? `This is PC2: λ₂ = ${num(l2)}.` : ''}
          </p>
          <p className="text-sm text-muted">The violet dots are the shadows of the points on u; the band shows ±2 standard deviations along u.</p>
        </>
      }
      goals={goals}
    />
  );
}
