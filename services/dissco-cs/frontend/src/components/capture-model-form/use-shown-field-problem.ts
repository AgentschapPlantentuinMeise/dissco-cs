import { FocusEvent } from 'react';
import { useLeftFields } from '../../hooks/use-left-fields';
import { InvalidKind, useReportInvalid } from './invalid-fields';

/**
 * Reports a field's problem to the form (which then refuses to save or submit, see InvalidKind) and
 * decides when to show it: once the volunteer has left the field, not while still typing, or at once
 * when the form refused a save. A field made of several inputs counts as left only when focus moves
 * outside all of them (put onLeave on their wrapper).
 * @param reportKey unique within the form (see useReportInvalid)
 * @param kind what the form refuses while the problem lasts (see InvalidKind)
 * @param problem the field's current problem, or null
 * @param scope optional: a new scope starts as not left yet (e.g. the field switched input mode)
 * Returns: shownProblem (null while the problem should not show yet) and onLeave, an onBlur handler.
 */
export function useShownFieldProblem<P extends string>(reportKey: string, kind: InvalidKind, problem: P | null, scope?: unknown) {
  const formShowsErrors = useReportInvalid(reportKey, problem !== null ? kind : null);
  const { left, leave } = useLeftFields<'field'>(scope);
  const onLeave = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget)) leave('field')();
  };
  return { shownProblem: problem && (left.field || formShowsErrors) ? problem : null, onLeave };
}
