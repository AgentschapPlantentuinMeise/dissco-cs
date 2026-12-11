import { escapeRegExp } from 'lodash-es';
import { daysInMonth } from '@dissco-cs/shared-types';

// The "Input format" a model author can set on a text field in Madoc's model editor, read the way
// madoc-ts reads it (guided-formats.ts, input-mask.ts and text-field-format.ts there). Only checking
// is done here: Madoc also has a live mask that types the separators for you (25122024 becomes
// 25-12-2024), but that takes hundreds of lines of cursor handling. Here the volunteer types the
// separators; the hint below the field shows them.

export type TextFormatLabelKey =
  | 'annotate_format_number_whole'
  | 'annotate_format_number_decimal'
  | 'annotate_format_number_decimal_comma'
  | 'annotate_format_number_any';

export interface TextFormat {
  // A translation key for the number formats; for the others the template itself ('DD-MM-YYYY',
  // 'MS-####'), which Madoc does not translate either.
  label: { key: TextFormatLabelKey } | { text: string };
  example?: string;
  // Only for the number formats: typing is limited to what can still become a valid number.
  number?: { decimal?: '.' | ','; allowNegative: boolean };
  inputMode?: 'numeric' | 'decimal';
  // A complete value. The named groups D, M, Y, H, m and s are also checked as a real date and time.
  complete: RegExp;
}

export type TextFormatProblem = 'format' | 'range';

type FormatConfig = { inputFormat?: string; formatTemplate?: string; allowNegative?: boolean; multiline?: boolean };

const NUMBER_PRESETS = new Map<string, { key: TextFormatLabelKey; decimal?: '.' | ','; example: string }>([
  ['number-whole', { key: 'annotate_format_number_whole', example: '001234' }],
  ['number-decimal', { key: 'annotate_format_number_decimal', decimal: '.', example: '1234.56' }],
  ['number-decimal-comma', { key: 'annotate_format_number_decimal_comma', decimal: ',', example: '1234,56' }],
]);

// Preset id -> [template, example].
const DATE_TIME_PRESETS = new Map<string, [string, string]>([
  ['date-dmy', ['DD-MM-YYYY', '25-12-2024']],
  ['date-dmy-slash', ['DD/MM/YYYY', '25/12/2024']],
  ['date-dmy-dot', ['DD.MM.YYYY', '25.12.2024']],
  ['date-ymd', ['YYYY-MM-DD', '2024-12-25']],
  ['date-mdy-slash', ['MM/DD/YYYY', '12/25/2024']],
  ['date-my', ['MM/YYYY', '12/2024']],
  ['date-y', ['YYYY', '2024']],
  ['time-hm', ['HH:mm', '14:30']],
  ['time-hms', ['HH:mm:ss', '14:30:05']],
  ['datetime-dmy-hm', ['DD-MM-YYYY HH:mm', '25-12-2024 14:30']],
  ['datetime-dmy-hms', ['DD-MM-YYYY HH:mm:ss', '25-12-2024 14:30:05']],
  ['datetime-dmy-slash-hm', ['DD/MM/YYYY HH:mm', '25/12/2024 14:30']],
  ['datetime-ymd-hm', ['YYYY-MM-DD HH:mm', '2024-12-25 14:30']],
  ['datetime-ymd-hms', ['YYYY-MM-DD HH:mm:ss', '2024-12-25 14:30:05']],
  ['datetime-iso-hm', ['YYYY-MM-DDTHH:mm', '2024-12-25T14:30']],
]);

// Madoc's older formats, from before the presets: 24-hour time with optional seconds and fractions.
const LEGACY_TIME = '(?<H>[01][0-9]|2[0-3]):(?<m>[0-5][0-9])(?::(?<s>[0-5][0-9])(?:\\.[0-9]{1,3})?)?';
const LEGACY_FORMATS = new Map<string, TextFormat>([
  ['number', { label: { key: 'annotate_format_number_any' }, inputMode: 'decimal', complete: /^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/ }],
  ['time', { label: { text: 'HH:mm' }, example: '14:30', complete: new RegExp(`^${LEGACY_TIME}$`) }],
  [
    'date-time',
    { label: { text: 'DD-MM-YYYY HH:mm' }, example: '25-12-2024 14:30', complete: new RegExp(`^(?<D>[0-9]{2})-(?<M>[0-9]{2})-(?<Y>[0-9]{3,4}) ${LEGACY_TIME}$`) },
  ],
]);

function numberFormat(id: string, allowNegative: boolean): TextFormat | null {
  const preset = NUMBER_PRESETS.get(id);
  if (!preset) return null;
  const sign = allowNegative ? '-?' : '';
  const decimal = preset.decimal && escapeRegExp(preset.decimal);
  return {
    label: { key: preset.key },
    example: preset.example,
    number: { decimal: preset.decimal, allowNegative },
    // A phone's number keyboard often has no minus sign.
    inputMode: allowNegative ? undefined : preset.decimal ? 'decimal' : 'numeric',
    // At least one digit, and not ending on the decimal sign.
    complete: new RegExp(decimal ? `^${sign}(?:[0-9]+(?:${decimal}[0-9]+)?|${decimal}[0-9]+)$` : `^${sign}[0-9]+$`),
  };
}

// A year may have three digits: historical records have years like 812.
function dateTimeFormat(id: string): TextFormat | null {
  const preset = DATE_TIME_PRESETS.get(id);
  if (!preset) return null;
  const [template, example] = preset;
  const source = escapeRegExp(template).replace(/D+|M+|Y+|H+|m+|s+/g, run => `(?<${run[0]}>[0-9]{${run[0] === 'Y' ? '3,4' : run.length}})`);
  return { label: { text: template }, example, inputMode: 'numeric', complete: new RegExp(`^${source}$`) };
}

// A pattern of the model author's own: # is a digit, @ a letter (any alphabet), * a letter or digit,
// \ makes the next character literal, anything else is literal. Madoc refuses to save a pattern
// that breaks its limits (1 to 48 characters, 1 to 32 slots); such a field stays free text here.
function customFormat(pattern: string | undefined): TextFormat | null {
  if (!pattern || pattern.length > 48) return null;
  let source = '';
  let label = '';
  let example = '';
  let slots = 0;
  let digits = 0;
  let letters = 0;
  let onlyDigits = true;
  let escaped = false;
  for (const char of pattern) {
    if (!escaped && char === '\\') {
      escaped = true;
      continue;
    }
    label += char;
    if (escaped || !'#@*'.includes(char)) {
      source += escapeRegExp(char);
      example += char;
    } else {
      slots++;
      source += char === '#' ? '[0-9]' : char === '@' ? '\\p{L}' : '[\\p{L}0-9]';
      example += char === '@' ? String.fromCharCode(65 + (letters++ % 26)) : String(++digits % 10);
      onlyDigits &&= char === '#';
    }
    escaped = false;
  }
  if (escaped || slots < 1 || slots > 32) return null;
  return { label: { text: label }, example, inputMode: onlyDigits ? 'numeric' : undefined, complete: new RegExp(`^${source}$`, 'u') };
}

/**
 * The input format of a text field, or null for free text: no format, 'text', a multiline field
 * (Madoc keeps the setting there but no longer applies it), an id this code does not know (a newer
 * Madoc format must never block the form) or a broken custom pattern.
 */
export function resolveTextFormat(config: FormatConfig): TextFormat | null {
  const id = config.inputFormat;
  if (config.multiline || !id) return null;
  if (id === 'custom') return customFormat(config.formatTemplate);
  return numberFormat(id, !!config.allowNegative) ?? dateTimeFormat(id) ?? LEGACY_FORMATS.get(id) ?? null;
}

/**
 * What a number field holds after the volunteer typed `typed`: the text with a typed . or , turned
 * into the format's decimal sign, or null when it can no longer become a valid number (the field
 * then keeps its old value). Any text passes for a format that is not a number preset, and while
 * the previous value already did not fit (saved before the format was set): otherwise not even
 * deleting a character would be accepted, and the value could never be corrected.
 */
export function typedNumber(format: TextFormat, typed: string, previous: string): string | null {
  const { number } = format;
  if (!number) return typed;
  const sign = number.allowNegative ? '-?' : '';
  const decimal = number.decimal ? `(?:${escapeRegExp(number.decimal)}[0-9]*)?` : '';
  const partial = new RegExp(`^${sign}[0-9]*${decimal}$`);
  if (!partial.test(previous)) return typed;
  const text = number.decimal ? typed.replace(/[.,]/g, number.decimal) : typed;
  return partial.test(text) ? text : null;
}

/**
 * What is wrong with a value, if anything: 'format' when it does not have the format's shape,
 * 'range' when it does but is no real date or time (31-04-2024, 25:00). An empty value is fine:
 * whether the field must be filled is the required rule's job.
 */
export function textFormatProblem(format: TextFormat, value: string): TextFormatProblem | null {
  if (!value) return null;
  const match = format.complete.exec(value);
  if (!match) return 'format';
  return match.groups && !dateTimeExists(match.groups) ? 'range' : null;
}

function dateTimeExists(groups: Record<string, string | undefined>): boolean {
  const part = (name: string) => (groups[name] === undefined ? undefined : Number(groups[name]));
  const [day, month, year, hour, minute, second] = ['D', 'M', 'Y', 'H', 'm', 's'].map(part);
  if (month !== undefined && (month < 1 || month > 12)) return false;
  if (day !== undefined && (day < 1 || day > (month !== undefined && year !== undefined ? daysInMonth(year, month) : 31))) return false;
  if (hour !== undefined && hour > 23) return false;
  if (minute !== undefined && minute > 59) return false;
  return second === undefined || second <= 59;
}

/** The format's name for people, e.g. "Whole number" or "DD-MM-YYYY". @param t translates the number formats' keys */
export function textFormatLabel(format: TextFormat, t: (key: TextFormatLabelKey) => string): string {
  return 'key' in format.label ? t(format.label.key) : format.label.text;
}
