import { describe, expect, it } from 'vitest';
import { initialIcon } from '../../src/utility/site-theme';

const svgOf = (url: string) => decodeURIComponent(url.replace('data:image/svg+xml,', ''));
const letterOf = (url: string) => svgOf(url).match(/<text[^>]*>(.*)<\/text>/)?.[1];

describe('initialIcon', () => {
  it('shows the first letter of the name in upper case, on the given colour', () => {
    const url = initialIcon('  doeDat', '#1a5b66');
    expect(url.startsWith('data:image/svg+xml,')).toBe(true);
    expect(letterOf(url)).toBe('D');
    expect(svgOf(url)).toContain('fill="#1a5b66"');
  });

  it('keeps a character outside the basic plane whole', () => {
    expect(letterOf(initialIcon('🦋 Vlinders', '#000'))).toBe('🦋');
  });

  it('escapes a name that starts with a markup character', () => {
    expect(letterOf(initialIcon('<Museum>', '#000'))).toBe('&lt;');
    expect(letterOf(initialIcon('& Co', '#000'))).toBe('&amp;');
  });

  it('shows only the square for an empty name', () => {
    expect(letterOf(initialIcon('   ', '#000'))).toBe('');
  });
});
