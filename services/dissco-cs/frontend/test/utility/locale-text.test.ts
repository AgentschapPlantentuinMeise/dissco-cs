import { describe, expect, it } from 'vitest';

import { projectLabel } from '../../src/utility/locale-text';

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
