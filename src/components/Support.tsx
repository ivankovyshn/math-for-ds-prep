import type { ReactNode } from 'react';

/**
 * The author's Monobank jar. The whole app links to this one address (and .github/FUNDING.yml repeats it for
 * GitHub's Sponsor button): if the jar is ever closed, change it in both places.
 */
export const SUPPORT_URL = 'https://send.monobank.ua/jar/6uYPW2f87i';

/**
 * A plain link to the jar, opened in a new tab. Support is only ever asked for with a link like this: no pop-ups,
 * no reminders, nothing inside a lesson.
 */
export function SupportLink({ children }: { children: ReactNode }) {
  return (
    <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap font-bold text-accent underline underline-offset-2 hover:brightness-110">
      {children}
    </a>
  );
}
