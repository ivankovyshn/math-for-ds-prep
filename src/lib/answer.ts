/**
 * Typed answers (questions with `typed: true`) are whole numbers. These helpers read what the learner typed.
 */

/** Reads a whole number: an optional sign (−, - or +) and digits, with spaces allowed between digit groups. */
export function parseWholeNumber(text: string): number | null {
  const s = text.replace(/[\s   ]/g, '').replace(/^[−–]/, '-');
  if (!/^[-+]?\d{1,12}$/.test(s)) return null;
  const n = Number(s);
  return n === 0 ? 0 : n; // no −0
}

/**
 * Keeps what can belong to a number while typing. Letters are dropped (H, C and N stay shortcuts), but a decimal
 * point or comma is kept, so that "2.5" is reported as not a whole number instead of quietly becoming 25.
 */
export const cleanTyped = (text: string) => text.replace(/[^\d\s+\-−–.,]/g, '').slice(0, 16);

/** Why a typed answer could not be read; shown under the field, and no heart is lost. */
export const unreadable = (text: string) =>
  /[.,]/.test(text) ? 'The answer is a whole number: no decimals or fractions.' : 'Enter a whole number, such as 12 or −3.';

/** A whole number as the field shows it, with a real minus sign. */
export const showWhole = (n: number) => (n < 0 ? `−${-n}` : String(n));
