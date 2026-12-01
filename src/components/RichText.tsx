import { Fragment, memo, useMemo } from 'react';
import katex from 'katex';
import { TermText } from './Glossary.tsx';

const render = (tex: string, displayMode: boolean) =>
  katex.renderToString(tex, { displayMode, throwOnError: false, strict: false });

/** A KaTeX formula. `block` renders it centred on its own line. */
export const Tex = memo(function Tex({ tex, block = false }: { tex: string; block?: boolean }) {
  const html = useMemo(() => render(tex, block), [tex, block]);
  return block ? (
    <div dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <span dangerouslySetInnerHTML={{ __html: html }} />
  );
});

/** Text in which $...$ is rendered as maths. Glossary terms in the rest become tappable inside a GlossaryScope. */
function Maths({ text }: { text: string }) {
  const parts = text.split('$');
  return <>{parts.map((p, i) => (i % 2 ? <Tex key={i} tex={p} /> : <Fragment key={i}><TermText text={p} /></Fragment>))}</>;
}

/** Text with <c>inline code</c> pieces; everything else may contain $...$ maths. */
function CodeAndMaths({ text }: { text: string }) {
  const parts = text.split(/<c>([\s\S]*?)<\/c>/g);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <code key={i} className="code-inline">{p}</code>
        ) : (
          <Maths key={i} text={p} />
        ),
      )}
    </>
  );
}

/** One line of text with $...$ maths, <c>code</c> and <i>emphasis</i>; emphasis may contain maths and code. */
export const Inline = memo(function Inline({ text }: { text: string }) {
  const parts = text.split(/<i>(.*?)<\/i>/g);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <em key={i} className="font-bold not-italic">
            <CodeAndMaths text={p} />
          </em>
        ) : (
          <CodeAndMaths key={i} text={p} />
        ),
      )}
    </>
  );
});

/** Multi-paragraph text: blank lines separate paragraphs, "• " starts a bullet. */
export function RichText({ text, className = '' }: { text: string; className?: string }) {
  const blocks = text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className={`space-y-3 ${className}`}>
      {blocks.map((b, i) =>
        b.startsWith('• ') ? (
          <div key={i} className="flex gap-3">
            <span className="mt-[0.55em] h-2.5 w-2.5 shrink-0 rounded-sm bg-accent" />
            <p><Inline text={b.slice(2)} /></p>
          </div>
        ) : (
          <p key={i}><Inline text={b} /></p>
        ),
      )}
    </div>
  );
}
