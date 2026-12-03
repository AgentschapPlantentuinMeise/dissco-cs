import { ReactNode } from 'react';

// A small grey label for a property of an item ("Closed", "Unanswered"), not a status: square
// and quiet, so it does not compete with a StatusBadge.
export function Tag({ children }: { children: ReactNode }) {
  return <span className="text-[0.68rem] font-semibold text-muted bg-surface-muted rounded px-1.5 py-0.5">{children}</span>;
}
