import { lazy, Suspense } from 'react';
import type { SandboxBlock } from '../types.ts';

/** Each sandbox is its own chunk, fetched when a lecture first shows it. */
const LinearMap = lazy(() => import('./LinearMap.tsx'));
const GradientDescent = lazy(() => import('./GradientDescent.tsx'));
const CentralLimit = lazy(() => import('./CentralLimit.tsx'));
const BayesCount = lazy(() => import('./BayesCount.tsx'));

function Body({ block }: { block: SandboxBlock }) {
  switch (block.type) {
    case 'linearMap':
      return <LinearMap preset={block.preset} />;
    case 'gradientDescent':
      return <GradientDescent preset={block.preset} />;
    case 'clt':
      return <CentralLimit />;
    case 'bayesCount':
      return <BayesCount />;
  }
}

/** A sandbox block of a lecture: the interactive figure, reset when its section is shown again. */
export function Sandbox({ block }: { block: SandboxBlock }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl border-2 border-line bg-surface" aria-label="Loading the interactive figure" />}>
      <Body block={block} />
    </Suspense>
  );
}
