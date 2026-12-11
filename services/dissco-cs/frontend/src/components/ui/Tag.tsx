import { ReactNode } from 'react';

// A small grey label for a property of an item ("Closed", "Unanswered"), not a status: square
// and quiet, so it does not compete with a StatusBadge. tone 'attention' makes it orange, for a
// property that asks the reader to check something.
export function Tag({ tone, children }: { tone?: 'attention'; children: ReactNode }) {
  const colors = tone === 'attention' ? 'text-attention-800 bg-attention-100' : 'text-muted bg-surface-muted';
  return <span className={`text-[0.68rem] font-semibold ${colors} rounded px-1.5 py-0.5`}>{children}</span>;
}
