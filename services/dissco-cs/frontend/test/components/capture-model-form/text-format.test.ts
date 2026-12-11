import { describe, expect, it } from 'vitest';
import { TextFormat, resolveTextFormat, textFormatLabel, textFormatProblem, typedNumber } from '../../../src/components/capture-model-form/text-format';

function format(config: Parameters<typeof resolveTextFormat>[0]): TextFormat {
  const resolved = resolveTextFormat(config);
  if (!resolved) throw new Error(`no format for ${JSON.stringify(config)}`);
  return resolved;
}

describe('resolveTextFormat', () => {
  it('treats no format, text, multiline, an unknown id and a broken pattern as free text', () => {
    expect(resolveTextFormat({})).toBeNull();
    expect(resolveTextFormat({ inputFormat: 'text' })).toBeNull();
    expect(resolveTextFormat({ inputFormat: 'number-whole', multiline: true })).toBeNull();
    expect(resolveTextFormat({ inputFormat: 'something-new' })).toBeNull();
    expect(resolveTextFormat({ inputFormat: 'custom', formatTemplate: 'MS-' })).toBeNull();
    expect(resolveTextFormat({ inputFormat: 'custom', formatTemplate: '##\\' })).toBeNull();
    expect(resolveTextFormat({ inputFormat: 'custom' })).toBeNull();
  });

  it("labels a custom pattern without its escapes and builds Madoc's example", () => {
    const code = format({ inputFormat: 'custom', formatTemplate: 'MS-@@ \\#####' });
    expect(textFormatLabel(code, key => key)).toBe('MS-@@ #####');
    expect(code.example).toBe('MS-AB #1234');
  });

  it('labels a number format with its translation key and a date with its template', () => {
    expect(textFormatLabel(format({ inputFormat: 'number-whole' }), key => `t:${key}`)).toBe('t:annotate_format_number_whole');
    expect(textFormatLabel(format({ inputFormat: 'date-dmy' }), key => key)).toBe('DD-MM-YYYY');
  });
});

describe('typedNumber', () => {
  it('allows only digits in a whole number', () => {
    const whole = format({ inputFormat: 'number-whole' });
    expect(typedNumber(whole, '00123', '')).toBe('00123');
    expect(typedNumber(whole, '12a', '')).toBeNull();
    expect(typedNumber(whole, '1.5', '')).toBeNull();
    expect(typedNumber(whole, '-1', '')).toBeNull();
  });

  it("turns a typed . or , into the format's decimal sign, once", () => {
    const comma = format({ inputFormat: 'number-decimal-comma' });
    expect(typedNumber(comma, '12.', '')).toBe('12,');
    expect(typedNumber(comma, '12,5', '')).toBe('12,5');
    expect(typedNumber(comma, '1,2,3', '')).toBeNull();
    expect(typedNumber(format({ inputFormat: 'number-decimal' }), '12,5', '')).toBe('12.5');
  });

  it('allows a leading minus only when the format allows negatives', () => {
    expect(typedNumber(format({ inputFormat: 'number-whole', allowNegative: true }), '-', '')).toBe('-');
    expect(typedNumber(format({ inputFormat: 'number-whole', allowNegative: true }), '1-', '')).toBeNull();
  });

  it('lets any text through for a format that is not a number preset', () => {
    expect(typedNumber(format({ inputFormat: 'date-dmy' }), 'abc', '')).toBe('abc');
  });

  it('lets a saved value that does not fit be corrected', () => {
    const whole = format({ inputFormat: 'number-whole' });
    expect(typedNumber(whole, '12 s', '12 st')).toBe('12 s');
    expect(typedNumber(whole, '12', '12 ')).toBe('12');
    expect(typedNumber(whole, '12a', '12')).toBeNull();
  });
});

describe('textFormatProblem', () => {
  it('accepts an empty value', () => {
    expect(textFormatProblem(format({ inputFormat: 'date-dmy' }), '')).toBeNull();
  });

  it('wants a complete number', () => {
    const decimal = format({ inputFormat: 'number-decimal' });
    expect(textFormatProblem(decimal, '12.5')).toBeNull();
    expect(textFormatProblem(decimal, '.5')).toBeNull();
    expect(textFormatProblem(decimal, '12.')).toBe('format');
    expect(textFormatProblem(format({ inputFormat: 'number-whole', allowNegative: true }), '-')).toBe('format');
  });

  it('checks the shape of a date, and that it exists', () => {
    const dmy = format({ inputFormat: 'date-dmy' });
    expect(textFormatProblem(dmy, '25-12-2024')).toBeNull();
    expect(textFormatProblem(dmy, '25/12/2024')).toBe('format');
    expect(textFormatProblem(dmy, '5-12-2024')).toBe('format');
    expect(textFormatProblem(dmy, '31-04-2024')).toBe('range');
    expect(textFormatProblem(dmy, '25-13-2024')).toBe('range');
    expect(textFormatProblem(dmy, '29-02-2024')).toBeNull();
    expect(textFormatProblem(dmy, '29-02-2023')).toBe('range');
    expect(textFormatProblem(dmy, '29-02-1900')).toBe('range');
  });

  it('accepts a three-digit historical year', () => {
    expect(textFormatProblem(format({ inputFormat: 'date-ymd' }), '812-03-01')).toBeNull();
    expect(textFormatProblem(format({ inputFormat: 'date-y' }), '812')).toBeNull();
  });

  it('checks hours, minutes and seconds', () => {
    const hms = format({ inputFormat: 'datetime-ymd-hms' });
    expect(textFormatProblem(hms, '2024-12-25 23:59:59')).toBeNull();
    expect(textFormatProblem(hms, '2024-12-25 24:00:00')).toBe('range');
    expect(textFormatProblem(hms, '2024-12-25 14:60:00')).toBe('range');
    expect(textFormatProblem(format({ inputFormat: 'datetime-iso-hm' }), '2024-12-25T14:30')).toBeNull();
  });

  it('reads the older formats like Madoc does', () => {
    expect(textFormatProblem(format({ inputFormat: 'number' }), '-1.5e3')).toBeNull();
    expect(textFormatProblem(format({ inputFormat: 'number' }), '1,5')).toBe('format');
    expect(textFormatProblem(format({ inputFormat: 'time' }), '14:30:05.250')).toBeNull();
    expect(textFormatProblem(format({ inputFormat: 'time' }), '24:00')).toBe('format');
    expect(textFormatProblem(format({ inputFormat: 'date-time' }), '31-04-2024 10:00')).toBe('range');
  });

  it('follows a custom pattern, with its fixed characters typed exactly', () => {
    const code = format({ inputFormat: 'custom', formatTemplate: 'MS-@*#' });
    expect(textFormatProblem(code, 'MS-é71')).toBeNull();
    expect(textFormatProblem(code, 'MS-ab1')).toBeNull();
    expect(textFormatProblem(code, 'ms-a71')).toBe('format');
    expect(textFormatProblem(code, 'MS-1a1')).toBe('format');
    expect(textFormatProblem(format({ inputFormat: 'custom', formatTemplate: 'A.(#)' }), 'A.(5)')).toBeNull();
    expect(textFormatProblem(format({ inputFormat: 'custom', formatTemplate: 'A.(#)' }), 'AX(5)')).toBe('format');
  });
});
