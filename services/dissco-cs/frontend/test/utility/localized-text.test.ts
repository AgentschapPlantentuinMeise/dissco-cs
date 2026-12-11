import { describe, expect, it } from 'vitest';
import { institutionLabel, manualLabel, projectLabel } from '../../src/utility/localized-text';

describe('projectLabel', () => {
  it('gives the label in the site language', () => {
    expect(projectLabel({ slug: 'herbarium', label: { nl: ['Herbarium'], en: ['Herbarium sheets'] } }, 'en')).toBe('Herbarium sheets');
  });

  it('falls back to the slug, then to an empty text', () => {
    expect(projectLabel({ slug: 'herbarium', label: {} }, 'nl')).toBe('herbarium');
    expect(projectLabel({ label: {} }, 'nl')).toBe('');
    expect(projectLabel(undefined, 'nl')).toBe('');
  });
});

describe('institutionLabel', () => {
  it('gives the name in the site language', () => {
    expect(institutionLabel({ id: 7, name: { nl: 'Plantentuin', en: 'Botanic Garden' } }, 'en')).toBe('Botanic Garden');
  });

  it('falls back to another filled language, then to #id', () => {
    expect(institutionLabel({ id: 7, name: { nl: 'Plantentuin' } }, 'fr')).toBe('Plantentuin');
    expect(institutionLabel({ id: 7, name: {} }, 'nl')).toBe('#7');
  });

  it('marks an inactive institution, and only that one', () => {
    expect(institutionLabel({ id: 7, name: { nl: 'Plantentuin' }, isActive: false }, 'nl', 'inactief')).toBe('Plantentuin (inactief)');
    expect(institutionLabel({ id: 7, name: { nl: 'Plantentuin' }, isActive: true }, 'nl', 'inactief')).toBe('Plantentuin');
  });
});

describe('manualLabel', () => {
  it('gives the title in the site language, else #id', () => {
    expect(manualLabel({ id: 3, title: { nl: 'Handleiding', en: 'Manual' } }, 'nl')).toBe('Handleiding');
    expect(manualLabel({ id: 3, title: {} }, 'en')).toBe('#3');
  });
});
