import { describe, expect, it } from 'vitest';

import { fieldOptionChoices, setFieldOptions } from '../../../../src/pages/site-management/form-management/form-layout-editor';

describe('fieldOptionChoices', () => {
  it('offers a partial date on a date field, and "Not stated" on text and date fields', () => {
    expect(fieldOptionChoices('date-field')).toEqual({ partialDate: true, notStatedValue: true });
    expect(fieldOptionChoices('text-field')).toEqual({ partialDate: false, notStatedValue: true });
    expect(fieldOptionChoices('checkbox-field')).toEqual({ partialDate: false, notStatedValue: false });
  });
});

describe('setFieldOptions', () => {
  it('sets the settings of one field and keeps the others', () => {
    const map = setFieldOptions({ other: { partialDate: true } }, 'locality', 'text-field', { notStatedValue: 'S.L.' });
    expect(map).toEqual({ other: { partialDate: true }, locality: { notStatedValue: 'S.L.' } });
  });

  it('removes a field whose settings are all off or empty', () => {
    expect(setFieldOptions({ eventDate: { partialDate: true } }, 'eventDate', 'date-field', {})).toEqual({});
    expect(setFieldOptions({ locality: { notStatedValue: 'S.L.' } }, 'locality', 'text-field', { notStatedValue: '  ' })).toEqual({});
  });

  it('drops settings the field type cannot have', () => {
    expect(setFieldOptions({}, 'verbatim', 'text-field', { partialDate: true })).toEqual({});
    expect(setFieldOptions({}, 'cultivated', 'checkbox-field', { notStatedValue: 'unknown' })).toEqual({});
  });
});
