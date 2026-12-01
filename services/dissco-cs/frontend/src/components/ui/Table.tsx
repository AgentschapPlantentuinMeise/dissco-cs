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
    ? 'max-[600px]:[&>tr]:block max-[600px]:[&>tr]:px-4 max-[600px]:[&>tr]:py-3 max-[600px]:[&>tr]:border-b max-[600px]:[&>tr]:border-gray-200'
    : '';
  return (
    <StackOnPhone.Provider value={stackOnPhone}>
      <div className={`bg-white border-t border-gray-200 ${stackOnPhone ? '' : 'overflow-x-auto'} ${className}`}>
        <table className="w-full border-collapse text-sm text-gray-600">
          <thead>
            <tr className={`text-left text-[0.7rem] uppercase tracking-wide text-gray-400 ${stackOnPhone ? 'max-[600px]:hidden' : ''}`}>
              {head}
            </tr>
          </thead>
          <tbody className={stackRows}>{children}</tbody>
        </table>
      </div>
    </StackOnPhone.Provider>
  );
}

export function Th({ className = '', ...props }: ComponentProps<'th'>) {
  return <th className={`px-4 py-3 font-bold ${className}`} {...props} />;
}

// A header that sorts the table: only the title is a button, so a filter field placed under it
// (children) can be used without sorting. The arrow shows the direction of the sorted column.
export function SortableTh<Key extends string>({ column, sort, onSort, label, children, className = '' }: {
  column: Key;
  sort: SortState<Key>;
  onSort: (column: Key) => void;
  label: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const active = sort.key === column;
  return (
    <Th className={className} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className="inline-flex items-center gap-1 bg-transparent border-0 p-0 uppercase whitespace-nowrap cursor-pointer select-none hover:text-gray-600"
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
  return <td className={`px-4 py-3 border-t border-gray-100 ${stack} ${className}`} {...props} />;
}
