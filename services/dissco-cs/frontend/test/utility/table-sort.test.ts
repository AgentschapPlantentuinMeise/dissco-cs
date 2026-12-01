import { describe, expect, it } from 'vitest';

import { nextSort, sortRows } from '../../src/utility/table-sort';

describe('nextSort', () => {
  it('turns the direction around on the same column', () => {
    expect(nextSort({ key: 'name', dir: 'asc' }, 'name', 'asc')).toEqual({ key: 'name', dir: 'desc' });
    expect(nextSort({ key: 'name', dir: 'desc' }, 'name', 'asc')).toEqual({ key: 'name', dir: 'asc' });
  });

  it('starts another column in its own first direction', () => {
    expect(nextSort({ key: 'name', dir: 'desc' }, 'date', 'desc')).toEqual({ key: 'date', dir: 'desc' });
    expect(nextSort({ key: 'date', dir: 'desc' }, 'name', 'asc')).toEqual({ key: 'name', dir: 'asc' });
  });
});

describe('sortRows', () => {
  it('sorts text in the order of the language, ignoring case', () => {
    expect(sortRows(['banaan', 'Appel', 'citroen'], v => v, 'asc', 'nl')).toEqual(['Appel', 'banaan', 'citroen']);
    expect(sortRows(['banaan', 'Appel', 'citroen'], v => v, 'desc', 'nl')).toEqual(['citroen', 'banaan', 'Appel']);
  });

  it('sorts numbers by size, not as text', () => {
    expect(sortRows([10, 9, 100], v => v, 'asc', 'nl')).toEqual([9, 10, 100]);
  });

  it('puts rows without a value last in both directions', () => {
    const rows: { v: string | null }[] = [{ v: 'b' }, { v: null }, { v: 'a' }, { v: '' }];
    expect(sortRows(rows, r => r.v, 'asc', 'nl').map(r => r.v)).toEqual(['a', 'b', null, '']);
    expect(sortRows(rows, r => r.v, 'desc', 'nl').map(r => r.v)).toEqual(['b', 'a', null, '']);
  });

  it('leaves the original list alone', () => {
    const rows = ['b', 'a'];
    sortRows(rows, v => v, 'asc', 'nl');
    expect(rows).toEqual(['b', 'a']);
  });
});
