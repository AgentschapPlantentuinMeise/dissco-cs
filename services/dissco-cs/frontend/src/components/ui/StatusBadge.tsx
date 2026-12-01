import { ReactNode } from 'react';

export type StatusBadgeTone = 'neutral' | 'waiting' | 'active' | 'done' | 'rejected';

const TONE_CLASSES: Record<StatusBadgeTone, string> = {
  neutral: 'bg-gray-100 text-gray-600',
  waiting: 'bg-[#fff3cd] text-[#856404]',
  active: 'bg-[#cfe2ff] text-[#0a4a8f]',
  done: 'bg-[#d1e7dd] text-[#0a5940]',
  rejected: 'bg-[#f8d7da] text-[#842029]',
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
