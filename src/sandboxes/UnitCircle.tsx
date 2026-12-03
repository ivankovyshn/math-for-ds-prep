import { useEffect, useState } from 'react';
import { Chip, COL, curvePath, Figure, Handle, num, SandboxCard, Slider, useDrag, useNarrow, useSettled, useTween, type Goal } from './kit.tsx';

/** The point (cos θ, sin θ) on the unit circle, and its height unrolled into the sine wave; sm-05. */
const EXACT: Record<number, [string, string]> = {
  0: ['1', '0'],
  30: ['√3/2', '1/2'],
  45: ['√2/2', '√2/2'],
  60: ['1/2', '√3/2'],
  90: ['0', '1'],
  120: ['−1/2', '√3/2'],
  135: ['−√2/2', '√2/2'],
  150: ['−√3/2', '1/2'],
  180: ['−1', '0'],
  210: ['−√3/2', '−1/2'],
  225: ['−√2/2', '−√2/2'],
  240: ['−1/2', '−√3/2'],
  270: ['0', '−1'],
  300: ['1/2', '−√3/2'],
  315: ['√2/2', '−√2/2'],
  330: ['√3/2', '−1/2'],
  360: ['1', '0'],
};

/** The four quadrants with the signs of cos θ and sin θ in each. */
const QUADRANTS = [
  ['I', 1, 1],
  ['II', -1, 1],
  ['III', -1, -1],
  ['IV', 1, -1],
] as const;

const gcd = (p: number, q: number): number => (q ? gcd(q, p % q) : p);

/** An angle in radians: a fraction of π for multiples of 15°, a decimal otherwise. */
function rad(d: number, unit = true): string {
  if (d === 0) return '0';
  if (d % 15) return `${num((d * Math.PI) / 180)}${unit ? ' rad' : ''}`;
  const g = gcd(d, 180);
  const top = d / g;
  const bottom = 180 / g;
  return `${top === 1 ? '' : top}π${bottom === 1 ? '' : `/${bottom}`}`;
}

/** An exact value with its decimal when the exact one is not a whole number. */
const value = (exact: string | undefined, v: number) => (exact ? (/[√/]/.test(exact) ? `${exact} ≈ ${num(v, 3)}` : exact) : num(v, 3));

export default function UnitCircle() {
  const narrow = useNarrow();
  const tween = useTween();
  const [deg, setDeg] = useState(60);
  const [radians, setRadians] = useState(false);
  const [half, setHalf] = useState<number[]>([]);
  const settled = useSettled(deg);

  useEffect(() => {
    if ((settled === 30 || settled === 150) && !half.includes(settled)) setHalf((h) => [...h, settled]);
  }, [settled, half]);

  const W = narrow ? 340 : 520;
  const H = narrow ? 210 : 240;
  const R = narrow ? 72 : 92;
  const CX = narrow ? 84 : 112;
  const CY = H / 2;
  const WX = narrow ? 178 : 236;
  const WW = W - WX - (narrow ? 12 : 22);
  const fs = narrow ? 12 : 13;

  const th = (deg * Math.PI) / 180;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const px = CX + R * c;
  const py = CY - R * s;
  const wx = WX + (deg / 360) * WW;
  const arc = 26;

  const drag = useDrag(W, H, (_, x, y) => {
    let d = Math.round((Math.atan2(CY - y, x - CX) * 180) / Math.PI);
    if (d < 0) d += 360;
    setDeg(d);
  });
  const go = (to: number) => {
    const from = deg;
    tween(500, (t) => setDeg(Math.round(from + (to - from) * t)));
  };
  const show = (d: number) => (radians ? rad(d, false) : `${d}°`);
  // On an axis the angle is in no quadrant.
  const quadrant = deg % 90 ? Math.floor((deg % 360) / 90) : -1;
  const tan = Math.abs(c) < 1e-9 ? 'undefined: cos θ = 0' : num(s / c, 3);

  const goals: Goal[] = [
    { id: 'eq', text: 'Find the angle past 90° where sin θ = cos θ', met: deg === 225 },
    { id: 'half', text: 'Find both angles in one turn where sin θ = 1/2', met: half.length === 2 },
    { id: 'neg', text: 'Find the angle where cos θ = −1', met: deg === 180 },
  ];

  return (
    <SandboxCard
      hint="Drag the point around the circle, or use the slider."
      chips={
        <>
          <div className="flex flex-wrap gap-1.5">
            {[30, 45, 60, 90].map((d) => (
              <Chip key={d} pressed={deg === d} onClick={() => go(d)}>
                {show(d)}
              </Chip>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Chip pressed={!radians} onClick={() => setRadians(false)}>
              Degrees
            </Chip>
            <Chip pressed={radians} onClick={() => setRadians(true)}>
              Radians
            </Chip>
          </div>
        </>
      }
      figure={
        <Figure w={W} h={H} label="The unit circle with the cosine and sine of the angle, and the sine unrolled into a wave" drag={drag}>
          <line x1={CX - R - 12} y1={CY} x2={CX + R + 12} y2={CY} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <line x1={CX} y1={CY - R - 12} x2={CX} y2={CY + R + 12} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <circle cx={CX} cy={CY} r={R} style={{ fill: 'none', stroke: COL.line, strokeWidth: 2.5 }} />
          {QUADRANTS.map(([name, sx, sy], i) => (
            <text
              key={name}
              x={CX + sx * (R + 8)}
              y={sy > 0 ? CY - R - 8 : CY + R + 16}
              textAnchor={sx > 0 ? 'end' : 'start'}
              style={{ fill: quadrant === i ? COL.fg : COL.muted, fillOpacity: quadrant === i ? 1 : 0.6, fontSize: 11, fontWeight: 800 }}
            >
              {name} ({sx > 0 ? '+' : '−'}, {sy > 0 ? '+' : '−'})
            </text>
          ))}
          <line x1={WX} y1={CY} x2={WX + WW + 6} y2={CY} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          <line x1={WX} y1={CY - R - 6} x2={WX} y2={CY + R + 6} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeOpacity: 0.7 }} />
          {[90, 180, 270, 360].map((d) => {
            const x = WX + (d / 360) * WW;
            return (
              <g key={d}>
                <line x1={x} y1={CY - 4} x2={x} y2={CY + 4} style={{ stroke: COL.muted, strokeWidth: 1.5 }} />
                {(!narrow || d % 180 === 0) && (
                  <text x={x} y={CY + 19} textAnchor={d === 360 ? 'end' : 'middle'} style={{ fill: COL.muted, fontSize: 12, fontWeight: 800 }}>
                    {show(d)}
                  </text>
                )}
              </g>
            );
          })}
          <path d={curvePath(Math.sin, 0, 2 * Math.PI, (t) => WX + (t / (2 * Math.PI)) * WW, (v) => CY - R * v)} style={{ fill: 'none', stroke: COL.line, strokeWidth: 2 }} />
          {deg > 0 && (
            <path
              d={curvePath(Math.sin, 0, th, (t) => WX + (t / (2 * Math.PI)) * WW, (v) => CY - R * v, Math.max(2, deg))}
              style={{ fill: 'none', stroke: COL.danger, strokeWidth: 4, strokeLinecap: 'round' }}
            />
          )}
          <line x1={px} y1={py} x2={wx} y2={py} style={{ stroke: COL.muted, strokeWidth: 1.5, strokeDasharray: '4 5' }} />
          {deg > 0 && deg < 360 && (
            <path d={`M${CX + arc} ${CY} A${arc} ${arc} 0 ${deg > 180 ? 1 : 0} 0 ${(CX + arc * c).toFixed(1)} ${(CY - arc * s).toFixed(1)}`} style={{ fill: 'none', stroke: COL.warn, strokeWidth: 2.5 }} />
          )}
          <line x1={CX} y1={CY} x2={px} y2={py} style={{ stroke: COL.fg, strokeWidth: 2, strokeOpacity: 0.6 }} />
          <line x1={CX} y1={CY} x2={px} y2={CY} style={{ stroke: COL.accent, strokeWidth: 6, strokeLinecap: 'round' }} />
          <line x1={px} y1={CY} x2={px} y2={py} style={{ stroke: COL.danger, strokeWidth: 6, strokeLinecap: 'round' }} />
          {Math.abs(c) > 0.25 && (
            <text x={(CX + px) / 2} y={CY + (s >= 0 ? 20 : -9)} textAnchor="middle" style={{ fill: COL.accent, fontSize: fs, fontWeight: 800 }}>
              cos θ
            </text>
          )}
          {Math.abs(s) > 0.25 && (
            <text x={px + (c >= 0 ? 10 : -10)} y={(CY + py) / 2 + 5} textAnchor={c >= 0 ? 'start' : 'end'} style={{ fill: COL.danger, fontSize: fs, fontWeight: 800 }}>
              sin θ
            </text>
          )}
          <circle cx={wx} cy={py} r={7} style={{ fill: COL.danger, stroke: COL.bg, strokeWidth: 3 }} />
          <Handle x={px} y={py} id="p" color={COL.fg} />
        </Figure>
      }
      sliders={<Slider id="unit-circle-theta" label="θ" min={0} max={360} step={1} value={deg} onChange={setDeg} display={show(deg)} />}
      readout={
        <>
          <p className="font-mono text-sm">
            θ = {deg}° = {rad(deg)}
          </p>
          <p className="font-mono text-sm text-accent">cos θ = {value(EXACT[deg]?.[0], c)}</p>
          <p className="font-mono text-sm text-danger">sin θ = {value(EXACT[deg]?.[1], s)}</p>
          <p className="font-mono text-sm">tan θ = sin θ / cos θ = {tan}</p>
          <p className="text-sm text-muted">cos²θ + sin²θ = {num(c * c + s * s)}: the point never leaves the circle.</p>
        </>
      }
      goals={goals}
    />
  );
}
