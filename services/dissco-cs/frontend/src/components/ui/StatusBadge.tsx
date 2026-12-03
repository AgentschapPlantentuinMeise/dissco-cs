import { ReactNode } from 'react';

export type StatusBadgeTone = 'neutral' | 'waiting' | 'active' | 'done' | 'rejected';

const TONE_CLASSES: Record<StatusBadgeTone, string> = {
  neutral: 'bg-surface-muted text-muted',
  waiting: 'bg-attention-100 text-attention-800',
  active: 'bg-info-100 text-info-800',
  done: 'bg-success-100 text-success-800',
  rejected: 'bg-danger-100 text-danger-700',
};

// The coloured pill with a task's status. It only knows colours: what a status number means
// differs per kind of task, so each page maps its own statuses to a label and a tone.
export function StatusBadge({ tone, children }: { tone: StatusBadgeTone; children: ReactNode }) {
  return (
    <span className={`inline-block px-[10px] py-[3px] rounded-[12px] text-[0.75rem] font-semibold whitespace-nowrap ${TONE_CLASSES[tone]}`}>
      {children}
    </span>
  );
}
