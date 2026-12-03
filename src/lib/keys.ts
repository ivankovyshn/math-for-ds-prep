/**
 * Whether Enter belongs to the focused control: a button or link activates itself (Hint, Leave session, a
 * definition). An answer option (role="radio") does not: after picking one, Enter checks the answer.
 */
export function enterOnControl(e: KeyboardEvent): boolean {
  if (!(e.target instanceof Element)) return false;
  const control = e.target.closest('button, a[href], [role="button"]');
  return !!control && !control.matches('[role="radio"], :disabled');
}
