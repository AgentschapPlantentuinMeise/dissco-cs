import { createContext, useContext, useEffect } from 'react';

// What is wrong with a field, which decides what the form refuses:
// - 'date': the typed value cannot be stored (e.g. a day without a month), so the document keeps the
//   last valid value and a draft would hold something else than what the volunteer sees. Refuses
//   saving and submitting.
// - 'format': the text is stored exactly as typed but does not have the requested shape (e.g. MS-12
//   for MS-####). A draft may hold it; only submitting is refused.
export type InvalidKind = 'date' | 'format';

// The document alone cannot tell the form a field is invalid, so such a field reports itself here.
// showInvalid: the form refused a save or submit, so every invalid field shows its error now, also
// one the volunteer has not left yet.
export const InvalidFieldsContext = createContext<{ report: (key: string, kind: InvalidKind | null) => void; showInvalid: boolean }>({
  report: () => undefined,
  showInvalid: false,
});

/**
 * Reports what is wrong with the field `key` (unique within the form), or null; cleared when it unmounts.
 * Returns: whether the form refused a save or submit because of invalid fields (show the error now).
 */
export function useReportInvalid(key: string, kind: InvalidKind | null): boolean {
  const { report, showInvalid } = useContext(InvalidFieldsContext);
  useEffect(() => {
    report(key, kind);
    return () => report(key, null);
  }, [report, key, kind]);
  return showInvalid;
}
