import { useState, type CSSProperties } from 'react';
import { Action, Chip, COL, Figure, SandboxCard, Slider, useNarrow, type Goal } from './kit.tsx';

/**
 * Bayes by counting: 1,000 people, sorted into sick people who test positive, sick people the test misses,
 * healthy people who test positive and everyone else. P(sick | +) is the share of sick among the positives.
 */
export default function BayesCount() {
  const narrow = useNarrow();
  const [prevalence, setPrevalence] = useState(1);
  const [sensitivity, setSensitivity] = useState(90);
  const [falsePos, setFalsePos] = useState(5);
  const [onlyPositive, setOnlyPositive] = useState(false);

  const sick = Math.round(prevalence * 10);
  const healthy = 1000 - sick;
  const tp = Math.round((sick * sensitivity) / 100);
  const fn = sick - tp;
  const fp = Math.round((healthy * falsePos) / 100);
  const tn = healthy - fp;
  const post = tp + fp ? tp / (tp + fp) : 0;

  const cols = narrow ? 40 : 50;
  const cell = narrow ? 9 : 10;
  const W = cols * cell + 16;
  const H = (1000 / cols) * cell + 16;
  const groups: [number, CSSProperties][] = [
    [tp, { fill: COL.danger }],
    [fn, { fill: 'none', stroke: COL.danger, strokeWidth: 1.6, opacity: onlyPositive ? 0.15 : 1 }],
    [fp, { fill: COL.warn }],
    [tn, { fill: COL.muted, opacity: onlyPositive ? 0.08 : 0.32 }],
  ];
  const people = [];
  let i = 0;
  for (const [count, style] of groups) {
    for (let j = 0; j < count; j++, i++) {
      people.push(<rect key={i} x={8 + (i % cols) * cell} y={8 + Math.floor(i / cols) * cell} width={cell - 2} height={cell - 2} rx={2} style={style} />);
    }
  }

  const goals: Goal[] = [
    { id: 'half', text: 'Make a positive test mean at least a 50% chance of being sick', met: post >= 0.5 },
    { id: 'rare', text: 'Set sensitivity to 99% and keep P(sick | +) under 20%', met: sensitivity === 99 && post < 0.2 },
  ];

  return (
    <SandboxCard
      hint="Move the sliders; then show only the people who test positive."
      actions={
        <Action
          onClick={() => {
            setPrevalence(1);
            setSensitivity(90);
            setFalsePos(5);
          }}
        >
          Reset
        </Action>
      }
      chips={
        <div className="flex flex-wrap gap-1.5">
          <Chip pressed={!onlyPositive} onClick={() => setOnlyPositive(false)}>
            Everyone
          </Chip>
          <Chip pressed={onlyPositive} onClick={() => setOnlyPositive(true)}>
            Only positive tests
          </Chip>
        </div>
      }
      figure={
        <Figure w={W} h={H} label="1,000 people as squares: sick people who test positive, sick people missed, healthy people who test positive, and the rest">
          {people}
        </Figure>
      }
      sliders={
        <>
          <Slider id="bayes-prevalence" label="Prevalence" min={0.5} max={30} step={0.5} value={prevalence} onChange={setPrevalence} display={`${prevalence}%`} />
          <Slider id="bayes-sensitivity" label="Sensitivity" min={50} max={99} step={1} value={sensitivity} onChange={setSensitivity} display={`${sensitivity}%`} />
          <Slider id="bayes-false" label="False positives" min={1} max={30} step={1} value={falsePos} onChange={setFalsePos} display={`${falsePos}%`} />
        </>
      }
      readout={
        <>
          <p>
            Of 1,000 people: <b>{sick}</b> sick, <b>{healthy}</b> healthy.
          </p>
          <p className="text-sm">
            <Key style={{ background: COL.danger }} />
            {tp} sick {tp === 1 ? 'tests' : 'test'} positive · <Key style={{ border: `2px solid ${COL.danger}` }} />
            {fn} sick {fn === 1 ? 'is' : 'are'} missed · <Key style={{ background: COL.warn }} />
            {fp} healthy {fp === 1 ? 'tests' : 'test'} positive
          </p>
          <p className="font-mono text-sm">
            P(sick | +) = {tp} / ({tp} + {fp}) = <span className="text-[22px] font-black text-danger">{Math.round(post * 1000) / 10}%</span>
          </p>
        </>
      }
      goals={goals}
    />
  );
}

function Key({ style }: { style: CSSProperties }) {
  return <span className="mr-1 inline-block h-[11px] w-[11px] rounded-[3px] align-[-1px]" style={style} />;
}
