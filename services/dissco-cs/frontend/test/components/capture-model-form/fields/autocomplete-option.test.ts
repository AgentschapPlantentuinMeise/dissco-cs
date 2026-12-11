import { describe, expect, it } from 'vitest';

import { completionText, optionsForLanguage } from '../../../../src/components/capture-model-form/fields/autocomplete-option';

const belgium = {
  uri: 'BE',
  label: 'Belgium',
  language: { nl: 'België', fr: 'Belgique' },
};

describe('completionText', () => {
  it('returns the translation for the chosen language', () => {
    expect(completionText(belgium, 'nl')).toBe('België');
    expect(completionText(belgium, 'fr')).toBe('Belgique');
  });

  it('falls back to the root language for a regional code', () => {
    expect(completionText(belgium, 'nl-BE')).toBe('België');
  });

  it('falls back to the label when the language has no translation', () => {
    expect(completionText(belgium, 'en')).toBe('Belgium');
  });

  it('uses the label when language is a plain language code or missing', () => {
    expect(completionText({ uri: 'Q1', label: 'Henry Dybas', language: 'en' }, 'nl')).toBe('Henry Dybas');
    expect(completionText({ uri: 'Q1', label: 'Henry Dybas' }, 'nl')).toBe('Henry Dybas');
  });
});

// One row per language, as a Wikidata query returns them (sorted by code, then language).
const rows = [
  { uri: 'BE', label: 'Belgien', language: 'de' },
  { uri: 'BE', label: 'Belgium', language: 'en' },
  { uri: 'BE', label: 'Belgique', language: 'fr' },
  { uri: 'BE', label: 'België', language: 'nl' },
  { uri: 'XK', label: 'Kosovo', language: 'de' },
  { uri: 'XK', label: 'Kosovo', language: 'en' },
];

describe('optionsForLanguage', () => {
  it("keeps one row per uri in the user's language", () => {
    expect(optionsForLanguage(rows, 'nl').map(o => o.label)).toEqual(['België', 'Kosovo']);
    expect(optionsForLanguage(rows, 'fr')[0].label).toBe('Belgique');
  });

  it('falls back to the root language, then English', () => {
    expect(optionsForLanguage(rows, 'nl-BE')[0].label).toBe('België');
    expect(optionsForLanguage(rows, 'nl')[1].language).toBe('en');
  });

  it('keeps the first row when neither the language nor English exists', () => {
    expect(optionsForLanguage([{ uri: 'XK', label: 'Kosovo', language: 'de' }], 'nl')[0].language).toBe('de');
  });

  it('returns the options unchanged when no row has a language code', () => {
    const people = [
      { uri: 'Q1', label: 'Henry Dybas' },
      { uri: 'Q2', label: 'Henry Rusby' },
    ];
    expect(optionsForLanguage(people, 'nl')).toBe(people);
    const countries = [{ uri: 'BE', label: 'Belgium', language: { nl: 'België' } }];
    expect(optionsForLanguage(countries, 'nl')).toBe(countries);
  });
});
