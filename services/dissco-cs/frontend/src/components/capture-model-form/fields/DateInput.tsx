import { FocusEvent, FormEvent, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { EMPTY_PARTIAL_DATE, PartialDateParts, formatPartialDate, parsePartialDate, partialDateProblem } from '@dissco-cs/shared-types';
import { Button } from '../../ui/Button';
import { FieldErrorText } from '../../ui/FormField';
import { useReportInvalid } from '../invalid-fields';
import { useLeftFields } from '../../../hooks/use-left-fields';

const boxClass = 'border border-line-strong rounded px-2 py-1 text-[0.9rem]';
/** A complete ISO date, the only value the browser's date picker shows. */
const FULL_DATE = /^\d{4}-\d{2}-\d{2}$/;

const PROBLEM_KEY = {
  'day-without-month': 'annotate_date_day_without_month',
  'month-without-year': 'annotate_date_month_without_year',
  'year-not-four-digits': 'annotate_date_year_four_digits',
  'invalid-date': 'annotate_date_invalid',
} as const;

const PART_KEYS = {
  day: { label: 'annotate_date_day', placeholder: 'annotate_date_day_placeholder' },
  month: { label: 'annotate_date_month', placeholder: 'annotate_date_month_placeholder' },
  year: { label: 'annotate_date_year', placeholder: 'annotate_date_year_placeholder' },
} as const;

/**
 * One date, stored as ISO 8601. The browser's date picker; with `partial`, a link opens day, month
 * and year boxes instead, for a date of which only the month or year is known ("1890-03", "1890").
 * A stored partial date opens in the boxes. While the boxes or the picker hold something that is
 * not a date (a day without a month, 31 April), the last valid value stays stored and the field
 * reports itself invalid, so the form cannot be saved or submitted.
 * The link to switch between picker and boxes goes on the field's label row (`labelSlot`).
 * @param reportKey unique within the form, to report invalid input (see useReportInvalid)
 * @param labelSlot the spot on the label row for the switch link (FieldProps.labelSlot); no link while null
 */
export function DateInput({ value, onChange, partial, reportKey, labelSlot }: {
  value: string;
  onChange: (value: string) => void;
  partial: boolean;
  reportKey: string;
  labelSlot?: HTMLElement | null;
}) {
  const { t } = useTranslation('dissco-cs');
  const [useBoxes, setUseBoxes] = useState(partial && value !== '' && !FULL_DATE.test(value));
  const [parts, setParts] = useState<PartialDateParts>(parsePartialDate(value) ?? EMPTY_PARTIAL_DATE);
  // The picker hides what was typed from the page: for a date that does not exist (31 April) it
  // only reports an empty value, with validity.badInput set.
  const [pickerInvalid, setPickerInvalid] = useState(false);
  const problem = useBoxes ? partialDateProblem(parts) : pickerInvalid ? 'invalid-date' : null;
  const formShowsErrors = useReportInvalid(reportKey, problem !== null);
  // The error shows once the volunteer leaves the whole date (not when moving from day to month), or
  // when the form refused a save: not while still typing. Switching mode starts over (new scope).
  const { left, leave } = useLeftFields<'date'>(useBoxes);
  const shownProblem = problem && (left.date || formShowsErrors) ? problem : null;
  const onLeave = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget)) leave('date')();
  };

  // Follows a value set from outside (another task loaded, the other end of a period), but not
  // while the boxes hold an invalid date the user is still typing.
  useEffect(() => {
    if (partialDateProblem(parts) === null && formatPartialDate(parts) !== value) {
      setParts(parsePartialDate(value) ?? EMPTY_PARTIAL_DATE);
    }
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps -- only a new value may reset the boxes, not every keystroke

  // Switching starts empty, so a partial date never stays stored behind a picker that cannot show it.
  const switchTo = (boxes: boolean) => {
    setUseBoxes(boxes);
    setParts(EMPTY_PARTIAL_DATE);
    setPickerInvalid(false);
    if (value !== '') onChange('');
  };

  // Also on onInput: React skips onChange while the reported value stays '' (e.g. typing only a
  // day into an empty picker), and that input must still count as invalid.
  const onPickerInput = (e: FormEvent<HTMLInputElement>) => {
    const { validity, value: picked } = e.currentTarget;
    setPickerInvalid(validity.badInput);
    if (!validity.badInput && picked !== value) onChange(picked);
  };

  const setPart = (part: keyof PartialDateParts, typed: string) => {
    const next = { ...parts, [part]: typed.replace(/\D/g, '').slice(0, part === 'year' ? 4 : 2) };
    setParts(next);
    if (partialDateProblem(next) === null) onChange(formatPartialDate(next));
  };

  const switchLink = (boxes: boolean) =>
    partial &&
    labelSlot &&
    createPortal(
      <Button variant="text" size="sm" onClick={() => switchTo(boxes)}>
        {t(boxes ? 'annotate_date_incomplete' : 'annotate_date_use_picker')}
      </Button>,
      labelSlot,
    );

  if (!useBoxes) {
    return (
      <div onBlur={onLeave}>
        {/* While invalid the value stays '', as the picker reports it; otherwise React would put
            the stored date back over what the volunteer typed. */}
        <input
          type="date"
          aria-invalid={shownProblem !== null}
          className={`w-full ${boxClass} aria-[invalid=true]:border-danger-600`}
          value={!pickerInvalid && FULL_DATE.test(value) ? value : ''}
          onChange={onPickerInput}
          onInput={onPickerInput}
        />
        {shownProblem && <FieldErrorText>{t(PROBLEM_KEY[shownProblem])}</FieldErrorText>}
        {switchLink(true)}
      </div>
    );
  }

  const box = (part: keyof PartialDateParts, width: string) => (
    <input
      type="text"
      inputMode="numeric"
      aria-label={t(PART_KEYS[part].label)}
      placeholder={t(PART_KEYS[part].placeholder)}
      aria-invalid={shownProblem !== null}
      className={`${width} ${boxClass} aria-[invalid=true]:border-danger-600`}
      value={parts[part]}
      onChange={e => setPart(part, e.target.value)}
    />
  );

  return (
    <div onBlur={onLeave}>
      <div className="flex items-center gap-1">
        {box('day', 'w-[3.2em]')}
        <span className="text-muted">-</span>
        {box('month', 'w-[3.2em]')}
        <span className="text-muted">-</span>
        {box('year', 'w-[4.6em]')}
      </div>
      {shownProblem && <FieldErrorText>{t(PROBLEM_KEY[shownProblem])}</FieldErrorText>}
      {switchLink(false)}
    </div>
  );
}
