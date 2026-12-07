import { describe, expect, it } from 'vitest';

// The shared package has no test runner of its own; its pure helpers are tested here.
import { formatPartialDate, parsePartialDate, partialDateProblem } from '@dissco-cs/shared-types';

const parts = (day: string, month: string, year: string) => ({ day, month, year });

describe('partial date', () => {
  it('stores a full, a month-only and a year-only date as ISO 8601', () => {
    expect(formatPartialDate(parts('12', '3', '1890'))).toBe('1890-03-12');
    expect(formatPartialDate(parts('', '03', '1890'))).toBe('1890-03');
    expect(formatPartialDate(parts('', '', '1890'))).toBe('1890');
    expect(formatPartialDate(parts('', '', ''))).toBe('');
  });

  it('reads each stored form back into its parts', () => {
    expect(parsePartialDate('1890-03-12')).toEqual(parts('12', '03', '1890'));
    expect(parsePartialDate('1890-03')).toEqual(parts('', '03', '1890'));
    expect(parsePartialDate('1890')).toEqual(parts('', '', '1890'));
    expect(parsePartialDate('')).toEqual(parts('', '', ''));
  });

  it('does not read text that is not an ISO date, so it can be shown as it is', () => {
    expect(parsePartialDate('ca. 1890')).toBeNull();
    expect(parsePartialDate('12-03-1890')).toBeNull();
  });

  it('refuses a part in between left empty', () => {
    expect(partialDateProblem(parts('12', '', '1890'))).toBe('day-without-month');
    expect(partialDateProblem(parts('', '03', ''))).toBe('month-without-year');
  });

  it('refuses a date that does not exist, minding leap years', () => {
    expect(partialDateProblem(parts('31', '04', '1890'))).toBe('invalid-date');
    expect(partialDateProblem(parts('29', '02', '1900'))).toBe('invalid-date');
    expect(partialDateProblem(parts('29', '02', '2000'))).toBeNull();
    expect(partialDateProblem(parts('', '13', '1890'))).toBe('invalid-date');
    expect(partialDateProblem(parts('', '', '189'))).toBe('year-not-four-digits');
  });

  it('accepts a complete, partial or empty date', () => {
    expect(partialDateProblem(parts('12', '03', '1890'))).toBeNull();
    expect(partialDateProblem(parts('', '03', '1890'))).toBeNull();
    expect(partialDateProblem(parts('', '', '1890'))).toBeNull();
    expect(partialDateProblem(parts('', '', ''))).toBeNull();
  });
});
