import { createContext, useContext, useEffect } from 'react';

// A field whose typed value cannot be stored (e.g. a day without a month) keeps the last valid
// value in the document, so the document alone cannot tell the form something is wrong. Such a
// field reports itself here, and the form refuses to save or submit while any field is invalid.
// showInvalid: the form refused a save or submit, so every invalid field shows its error now, also
// one the volunteer has not left yet.
export const InvalidFieldsContext = createContext<{ report: (key: string, invalid: boolean) => void; showInvalid: boolean }>({
  report: () => undefined,
  showInvalid: false,
});

/**
 * Reports whether the field `key` (unique within the form) is invalid; cleared when it unmounts.
 * Returns: whether the form refused a save or submit because of invalid fields (show the error now).
 */
export function useReportInvalid(key: string, invalid: boolean): boolean {
  const { report, showInvalid } = useContext(InvalidFieldsContext);
  useEffect(() => {
    report(key, invalid);
    return () => report(key, false);
  }, [report, key, invalid]);
  return showInvalid;
}
