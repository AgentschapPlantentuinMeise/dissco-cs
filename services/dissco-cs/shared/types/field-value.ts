// A date typed in day, month and year boxes, stored as ISO 8601: a partial date leaves out the
// day, or the day and month ("1890-03", "1890").

/** A date as typed in three boxes. Each part is the digits typed, or '' when left empty. */
export interface PartialDateParts {
  day: string;
  month: string;
  year: string;
}

export const EMPTY_PARTIAL_DATE: PartialDateParts = { day: '', month: '', year: '' };

export type PartialDateProblem = 'day-without-month' | 'month-without-year' | 'year-not-four-digits' | 'invalid-date';

const ISO_PARTIAL_DATE = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;

/**
 * Reads a stored date into its three parts.
 * @param value the stored value: '', '1890', '1890-03' or '1890-03-12'
 * Returns: the parts, all '' for an empty value; null when the value is not such a date
 *   (e.g. "ca. 1890" typed before the field became a date), so the caller can show it as text.
 */
export function parsePartialDate(value: string): PartialDateParts | null {
  const trimmed = value.trim();
  if (trimmed === '') return { ...EMPTY_PARTIAL_DATE };
  const match = ISO_PARTIAL_DATE.exec(trimmed);
  if (!match) return null;
  return { year: match[1], month: match[2] ?? '', day: match[3] ?? '' };
}

/**
 * What is wrong with a date typed in three boxes, if anything. ISO 8601 can leave out the day, or
 * the day and month, but not a part in between: a day needs a month, a month needs a year.
 * @param parts the typed parts
 * Returns: the problem, or null when the parts form a valid (partial) date or are all empty.
 */
export function partialDateProblem(parts: PartialDateParts): PartialDateProblem | null {
  const { day, month, year } = parts;
  if (day === '' && month === '' && year === '') return null;
  if (day !== '' && month === '') return 'day-without-month';
  if (month !== '' && year === '') return 'month-without-year';
  if (!/^\d{4}$/.test(year)) return 'year-not-four-digits';
  if (month === '') return null;
  const monthNumber = Number(month);
  if (!/^\d{1,2}$/.test(month) || monthNumber < 1 || monthNumber > 12) return 'invalid-date';
  if (day === '') return null;
  const dayNumber = Number(day);
  if (!/^\d{1,2}$/.test(day) || dayNumber < 1 || dayNumber > daysInMonth(Number(year), monthNumber)) return 'invalid-date';
  return null;
}

/**
 * The number of days in a month, leap years included.
 * @param year the full year, also a historical one with three digits (e.g. 812)
 * @param month 1 to 12
 * Returns: 28 to 31.
 */
export function daysInMonth(year: number, month: number): number {
  // Day 0 of the next month is the last day of this one. setUTCFullYear, not Date.UTC: Date.UTC
  // reads a year below 100 as 19xx.
  const date = new Date(0);
  date.setUTCFullYear(year, month, 0);
  return date.getUTCDate();
}

/**
 * The value to store for a date typed in three boxes.
 * @param parts the typed parts; check them with partialDateProblem first
 * Returns: '1890-03-12', '1890-03' or '1890' (month and day padded to two digits); '' when all
 *   parts are empty.
 */
export function formatPartialDate(parts: PartialDateParts): string {
  const pad = (part: string) => part.padStart(2, '0');
  if (parts.year === '') return '';
  if (parts.month === '') return parts.year;
  if (parts.day === '') return `${parts.year}-${pad(parts.month)}`;
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}
