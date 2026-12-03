import { FieldProps } from './registry';

// A plain textarea for the raw HTML; there is no WYSIWYG editor yet.
export function HtmlField({ field, path, onChange }: FieldProps) {
  return (
    <textarea
      className="w-full border border-line-strong rounded px-2 py-1 text-[0.9rem] font-mono"
      rows={5}
      value={field.value ?? ''}
      onChange={e => onChange(path, e.target.value)}
    />
  );
}
