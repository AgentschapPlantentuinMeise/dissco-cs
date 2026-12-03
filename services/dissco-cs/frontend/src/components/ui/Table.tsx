import { ComponentProps, createContext, ReactNode, useContext } from 'react';
import { LuChevronDown } from 'react-icons/lu';
import { SortState } from '../../utility/table-sort';

const StackOnPhone = createContext(false);

// Every table on the site, so they all share one look: a white band with a light, upper-case
// header row. Rows are plain <tr>s, because hover, clickable rows and expansion rows differ per
// table. stackOnPhone: below 600px the header disappears and each cell sits under the previous
// one, for tables that volunteers open on their phone; the others scroll sideways instead.
// The cell text style sits on <table>, so cells inherit it and a cell's own class always wins.
export function Table({ head, children, stackOnPhone = false, className = '' }: {
  head: ReactNode;
  children: ReactNode;
  stackOnPhone?: boolean;
  // Extra classes on the outer band, e.g. a margin.
  className?: string;
}) {
  const stackRows = stackOnPhone
    ? 'max-[600px]:[&>tr]:block max-[600px]:[&>tr]:px-4 max-[600px]:[&>tr]:py-3 max-[600px]:[&>tr]:border-b max-[600px]:[&>tr]:border-line'
    : '';
  return (
    <StackOnPhone.Provider value={stackOnPhone}>
      <div className={`bg-surface border-t border-line ${stackOnPhone ? '' : 'overflow-x-auto'} ${className}`}>
        {/* Fixed layout from lg: the column widths never depend on the rows, so a table does not jump
            when paging, sorting or filtering. Give narrow columns (dates, status, actions) a width on
            their Th; the columns without one share the rest. Below lg the layout stays automatic:
            the fixed widths alone would leave a column without width almost no room on a narrow
            screen, so there the content decides and the table scrolls sideways. */}
        <table className="w-full lg:table-fixed break-words border-collapse text-sm text-muted">
          <thead>
            <tr className={`text-left text-[0.8rem] uppercase tracking-[0.04em] text-muted border-b-2 border-line-strong ${stackOnPhone ? 'max-[600px]:hidden' : ''}`}>
              {head}
            </tr>
          </thead>
          <tbody className={stackRows}>{children}</tbody>
        </table>
      </div>
    </StackOnPhone.Provider>
  );
}

// The width of a column whose content is always about the same size, the same in every table.
// A content column gets a percentage in its own table, or nothing to share the rest.
const COLUMN_WIDTHS = {
  icon: 'w-[56px]', // one icon button (eye, pencil)
  actions: 'w-[96px]', // two icon buttons (edit and delete)
  button: 'w-[140px]', // one small text button
  status: 'w-[150px]', // a StatusBadge
  date: 'w-[150px]', // a date or "6 days ago"
  count: 'w-[100px]', // a number
} as const;

export type ColumnWidth = keyof typeof COLUMN_WIDTHS;

export function Th({ width, className = '', ...props }: ComponentProps<'th'> & { width?: ColumnWidth }) {
  return <th className={`px-4 py-3 font-semibold ${width ? COLUMN_WIDTHS[width] : ''} ${className}`} {...props} />;
}

// A header that sorts the table: only the title is a button, so a filter field placed under it
// (children) can be used without sorting. The arrow shows the direction of the sorted column.
export function SortableTh<Key extends string>({ column, sort, onSort, label, children, width, className = '' }: {
  column: Key;
  sort: SortState<Key>;
  onSort: (column: Key) => void;
  label: ReactNode;
  children?: ReactNode;
  width?: ColumnWidth;
  className?: string;
}) {
  const active = sort.key === column;
  return (
    <Th width={width} className={className} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className="inline-flex items-center gap-1 bg-transparent border-0 p-0 uppercase whitespace-nowrap cursor-pointer select-none hover:text-strong"
      >
        {label}
        <LuChevronDown
          aria-hidden="true"
          className={`transition-transform ${active ? 'opacity-100' : 'opacity-0'} ${active && sort.dir === 'desc' ? 'rotate-180' : ''}`}
        />
      </button>
      {children && <div className="mt-1.5">{children}</div>}
    </Th>
  );
}

export function Td({ className = '', ...props }: ComponentProps<'td'>) {
  const stackOnPhone = useContext(StackOnPhone);
  const stack = stackOnPhone ? 'max-[600px]:block max-[600px]:px-0 max-[600px]:py-[2px] max-[600px]:border-t-0' : '';
  return <td className={`px-4 py-3 border-t border-line-subtle ${stack} ${className}`} {...props} />;
}
