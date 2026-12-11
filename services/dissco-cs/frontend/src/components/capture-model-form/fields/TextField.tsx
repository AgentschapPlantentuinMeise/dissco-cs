import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldProps } from './registry';
import { FieldErrorText } from '../../ui/FormField';
import { resolveTextFormat, textFormatLabel, textFormatProblem, typedNumber } from '../text-format';
import { useShownFieldProblem } from '../use-shown-field-problem';

const PROBLEM_KEY = {
  format: 'annotate_format_wrong_shape',
  range: 'annotate_format_out_of_range',
} as const;

export function TextField({ field, path, onChange }: FieldProps) {
  const { t } = useTranslation('dissco-cs');
  const hintId = useId();
  const multiline = !!field.multiline;
  const inputClass = 'w-full border border-line-strong rounded px-2 py-1 text-[0.9rem]';
  const value: string = field.value ?? '';
  const format = resolveTextFormat(field);
  const { shownProblem, onLeave } = useShownFieldProblem(path.join('.'), 'format', format && textFormatProblem(format, value));

  if (multiline) {
    return (
      <textarea
        className={inputClass}
        rows={4}
        value={field.value ?? ''}
        onChange={e => onChange(path, e.target.value)}
      />
    );
  }

  const label = format && textFormatLabel(format, key => t(key));
  return (
    <div>
      <input
        type="text"
        className={`${inputClass} aria-[invalid=true]:border-danger-600`}
        value={value}
        inputMode={format?.inputMode}
        aria-invalid={shownProblem !== null}
        aria-describedby={format ? hintId : undefined}
        onBlur={onLeave}
        onChange={e => {
          const next = format ? typedNumber(format, e.target.value, value) : e.target.value;
          if (next !== null) onChange(path, next);
        }}
      />
      {format && (
        <span id={hintId} className="block mt-0.5 text-xs text-muted">
          {format.example ? t('annotate_format_hint', { format: label, example: format.example }) : label}
        </span>
      )}
      {shownProblem && <FieldErrorText>{t(PROBLEM_KEY[shownProblem])}</FieldErrorText>}
    </div>
  );
}
