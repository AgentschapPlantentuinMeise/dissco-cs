import { describe, expect, it } from 'vitest';

import { institutionLabel, manualLabel } from '../../src/utility/site-lang-text';

describe('institutionLabel', () => {
  it('gives the name in the site language', () => {
    expect(institutionLabel({ id: 7, name: { nl: 'Plantentuin', en: 'Botanic Garden' } }, 'en')).toBe('Botanic Garden');
  });

  it('falls back to another filled language, then to #id', () => {
    expect(institutionLabel({ id: 7, name: { nl: 'Plantentuin' } }, 'fr')).toBe('Plantentuin');
    expect(institutionLabel({ id: 7, name: {} }, 'nl')).toBe('#7');
  });
});

describe('manualLabel', () => {
  it('gives the title in the site language, else #id', () => {
    expect(manualLabel({ id: 3, title: { nl: 'Handleiding', en: 'Manual' } }, 'nl')).toBe('Handleiding');
    expect(manualLabel({ id: 3, title: {} }, 'en')).toBe('#3');
  });
});
