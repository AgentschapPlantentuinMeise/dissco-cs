import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TABLE_PAGE_SIZE, pageCount, pageOfItem, pageSlice } from '../utility/paging';
import { nextSort, sortRows, SortState, SortValue } from '../utility/table-sort';

// Sorts the rows of a table on the clicked column and pages through them, TABLE_PAGE_SIZE at a
// time. Sort and page live in component state, not in the URL, so after a refresh page 3 would
// not show other rows. A new sort starts again on page 1; a page's own search or filter sets page 1
// in its own handler.
// With `follow`, the page jumps to that row (an open or just saved row) whenever the page it is on
// changes, so a row moved onto another page by an edit or a sort stays in view.
export function useTableRows<Row, Key extends string, Id>(
  rows: Row[],
  options: {
    // NoInfer: the columns come from `valueOf`; inferred from here, Key would be just the one
    // starting column and every other column would be a type error.
    initialSort: SortState<NoInfer<Key>>;
    valueOf: Record<Key, (row: Row) => SortValue>;
    // Columns whose first click sorts descending (dates: newest first); the others start ascending.
    firstDesc?: NoInfer<Key>[];
    follow?: { id: Id | null; idOf: (row: Row) => Id };
  },
) {
  const { i18n } = useTranslation('dissco-cs');
  const { initialSort, valueOf, firstDesc = [], follow } = options;
  const [sort, setSort] = useState<SortState<Key>>(initialSort);
  const [page, setCurrentPage] = useState(1);

  // Memoized so a re-render without new rows or a new sort keeps the same array: an effect keyed on
  // it (the Review page's arrow keys) then does not re-run on every render. Only works when the
  // caller keeps `valueOf` stable (useMemo); a new `valueOf` every render simply sorts again.
  const sortValueOf = valueOf[sort.key];
  const sortedRows = useMemo(
    () => sortRows(rows, sortValueOf, sort.dir, i18n.language),
    [rows, sortValueOf, sort.dir, i18n.language],
  );
  const totalPages = pageCount(sortedRows.length, TABLE_PAGE_SIZE);
  // Capped, not written back: removing the last rows of the last page moves you one page back.
  const currentPage = Math.min(page, totalPages);

  const followId = follow?.id ?? null;
  const followPage = followId === null ? null : pageOfItem(sortedRows, row => follow?.idOf(row) === followId, TABLE_PAGE_SIZE);
  // Only on a change of that page, not on every new rows array: paging by hand away from the
  // followed row must not be pulled back.
  useEffect(() => {
    if (followPage !== null) setCurrentPage(followPage);
  }, [followPage]);

  const toggleSort = (key: Key) => {
    setSort(current => nextSort(current, key, firstDesc.includes(key) ? 'desc' : 'asc'));
    setCurrentPage(1);
  };

  return {
    sort,
    toggleSort,
    sortedRows,
    pageRows: pageSlice(sortedRows, currentPage, TABLE_PAGE_SIZE),
    currentPage,
    totalPages,
    setCurrentPage,
  };
}
