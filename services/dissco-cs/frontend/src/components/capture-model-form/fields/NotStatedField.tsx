import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

const boxClass = 'w-full border border-line-strong rounded px-2 py-1 text-[0.9rem]';

// A field that may be left out on the object, with a "Not stated" box under it. Ticked, the field
// stores the value agreed for this field in the form layout (e.g. 'unknown', 'S.L.') and is shown
// greyed out; unticked, it is emptied and can be filled in again. A volunteer so never needs to
// know or type that value, and a reopened task with that value shows the box ticked.
export function NotStatedField({ value, notStatedValue, onChange, children }: {
  value: unknown;
  notStatedValue: string;
  onChange: (value: string) => void;
  // The field itself, shown while the box is not ticked.
  children: ReactNode;
}) {
  const { t } = useTranslation('dissco-cs');
  const notStated = value === notStatedValue;

  return (
    <div>
      {notStated ? <input type="text" value={notStatedValue} disabled className={`${boxClass} bg-surface-muted text-muted`} /> : children}
      <label className="inline-flex items-center gap-2 mt-1 text-[0.8rem] text-muted cursor-pointer">
        <input type="checkbox" checked={notStated} onChange={e => onChange(e.target.checked ? notStatedValue : '')} />
        {t('annotate_not_stated')}
      </label>
    </div>
  );
}
