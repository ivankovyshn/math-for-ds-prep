import { GLOSSARY, type GlossaryEntry } from '../data/glossary.ts';
import type { ModuleId } from '../types.ts';

/** A piece of plain text: either text as is, or a glossary term found in it. */
export type TermPiece = string | { text: string; entry: GlossaryEntry };

interface Matcher {
  re: RegExp;
  byForm: Map<string, GlossaryEntry>;
}

const cache = new Map<ModuleId, Matcher>();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The forms an entry has in a module: its own plus that module's extra forms, unless the module is excluded. */
export function formsOf(entry: GlossaryEntry, moduleId: ModuleId): string[] {
  if (entry.notIn?.includes(moduleId)) return [];
  return [...entry.forms, ...(entry.formsIn?.[moduleId] ?? [])];
}

/** One regex per module with every form, longest first, so "gradient descent" wins over "gradient". */
function matcherFor(moduleId: ModuleId): Matcher {
  let m = cache.get(moduleId);
  if (m) return m;
  const byForm = new Map<string, GlossaryEntry>();
  for (const entry of GLOSSARY) {
    for (const form of formsOf(entry, moduleId)) {
      const key = form.toLowerCase();
      if (!byForm.has(key)) byForm.set(key, entry);
    }
  }
  const alternatives = [...byForm.keys()].sort((a, b) => b.length - a.length).map(escape).join('|');
  // Whole words only: no letter, digit or hyphen right before or after, so "prime" is not found in "primer"
  // and "product rule" not in "zero-product rule".
  const re = new RegExp(`(?<![\\p{L}\\p{N}-])(?:${alternatives})(?![\\p{L}\\p{N}-])`, 'giu');
  m = { re, byForm };
  cache.set(moduleId, m);
  return m;
}

/**
 * Splits plain text (no maths or code in it) into text and glossary terms. A lesson leaves the terms it teaches
 * plain: its own lecture defines them.
 */
export function findTerms(text: string, moduleId: ModuleId, lessonId?: string): TermPiece[] {
  const { re, byForm } = matcherFor(moduleId);
  const pieces: TermPiece[] = [];
  let last = 0;
  for (const match of text.matchAll(re)) {
    const entry = byForm.get(match[0].toLowerCase());
    if (!entry || (lessonId && entry.taught?.includes(lessonId))) continue;
    const at = match.index;
    if (at > last) pieces.push(text.slice(last, at));
    pieces.push({ text: match[0], entry });
    last = at + match[0].length;
  }
  if (last < text.length) pieces.push(text.slice(last));
  return pieces;
}
