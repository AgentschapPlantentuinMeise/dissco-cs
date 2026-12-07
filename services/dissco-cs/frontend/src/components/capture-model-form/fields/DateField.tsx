import { FieldProps } from './registry';
import { DateInput } from './DateInput';

// A date field, stored as ISO 8601; with the layout's partialDate also a date that is not complete.
export function DateField({ field, path, onChange, options, labelSlot }: FieldProps) {
  const value = typeof field.value === 'string' ? field.value : '';
  return <DateInput value={value} onChange={next => onChange(path, next)} partial={!!options?.partialDate} reportKey={path.join('.')} labelSlot={labelSlot} />;
}
