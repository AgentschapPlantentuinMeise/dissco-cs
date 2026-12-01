export type SortDir = 'asc' | 'desc';

/** The column a table is sorted on, and in which direction. */
export interface SortState<Key extends string> {
  key: Key;
  dir: SortDir;
}

/**
 * The sort after a click on a column header: the same column turns the direction around, another
 * column starts in its own first direction.
 * @param current the sort before the click
 * @param key the clicked column
 * @param firstDir the direction a first click on this column gives: 'desc' for dates (newest first),
 * 'asc' for text and numbers
 * Returns: the new sort.
 */
export function nextSort<Key extends string>(current: SortState<Key>, key: Key, firstDir: SortDir): SortState<Key> {
  if (current.key === key) return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  return { key, dir: firstDir };
}

export type SortValue = string | number | null | undefined;

const isEmpty = (value: SortValue) => value === null || value === undefined || value === '';

/**
 * The rows sorted on one value: text in the site language's alphabetical order, numbers by size.
 * Rows without a value come last in both directions, so "none" never pushes the real rows down.
 * @param rows the rows (not changed)
 * @param valueOf the value of a row to sort on, the same kind (text or number) for every row
 * @param dir the direction
 * @param language the site language (i18n.language), for comparing text
 * Returns: a new, sorted array; rows with the same value keep their order.
 */
export function sortRows<Row>(rows: Row[], valueOf: (row: Row) => SortValue, dir: SortDir, language: string): Row[] {
  const collator = new Intl.Collator(language);
  const sign = dir === 'asc' ? 1 : -1;
  return rows.slice().sort((a, b) => {
    const left = valueOf(a);
    const right = valueOf(b);
    if (isEmpty(left) || isEmpty(right)) return Number(isEmpty(left)) - Number(isEmpty(right));
    const result = typeof left === 'number' && typeof right === 'number' ? left - right : collator.compare(String(left), String(right));
    return sign * result;
  });
}
