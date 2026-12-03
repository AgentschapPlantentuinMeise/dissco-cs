import React from 'react';
import { useTranslation } from 'react-i18next';
import { LuEye } from 'react-icons/lu';
import { ReviewTaskDto } from '@dissco-cs/shared-types';
import { projectLabel } from '../../utility/locale-text';
import { subjectLabel } from './review-task-label';
import { SortKey } from './use-review-page';
import { SortState } from '../../utility/table-sort';
import { reviewStatusBadge } from './review-status';
import { rowHoverClass } from '../../components/ui/list-styles';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { SortableTh, Table, Td, Th } from '../../components/ui/Table';
import { IconButton } from '../../components/ui/IconButton';
import { formatDate } from '../../utility/format-date';

interface ReviewTableProps {
  visibleRows: ReviewTaskDto[];
  sort: SortState<SortKey>;
  toggleSort: (key: SortKey) => void;
  allVisibleSelected: boolean;
  toggleSelectAllVisible: () => void;
  selectedIds: Set<string>;
  toggleSelectRow: (id: string) => void;
  filterBySubmitter: (name: string) => void;
  onPreview: (row: ReviewTaskDto) => void;
  openRowId: string | null;
  onRowClick: (row: ReviewTaskDto) => void;
  /** Renders an extra row right under the clicked row (the opened row). */
  renderRowExpansion?: (row: ReviewTaskDto) => React.ReactNode;
}

export function ReviewTable({
  visibleRows,
  sort,
  toggleSort,
  allVisibleSelected,
  toggleSelectAllVisible,
  selectedIds,
  toggleSelectRow,
  filterBySubmitter,
  onPreview,
  openRowId,
  onRowClick,
  renderRowExpansion,
}: ReviewTableProps) {
  const { t, i18n } = useTranslation('dissco-cs');

  return (
    <Table
      head={
        <>
          <Th width="icon">
            <input type="checkbox" checked={allVisibleSelected} onChange={toggleSelectAllVisible} aria-label={t('review_bulk_select_all')} />
          </Th>
          <SortableTh column="project" sort={sort} onSort={toggleSort} label={t('review_col_project')} className="w-[18%]" />
          <SortableTh column="subject" sort={sort} onSort={toggleSort} label={t('review_col_subject')} />
          <SortableTh column="status" sort={sort} onSort={toggleSort} label={t('review_col_status')} width="status" />
          <SortableTh column="submitter" sort={sort} onSort={toggleSort} label={t('review_col_submitter')} className="w-[13%]" />
          <SortableTh column="reviewer" sort={sort} onSort={toggleSort} label={t('review_col_reviewer')} className="w-[13%]" />
          <SortableTh column="modifiedAt" sort={sort} onSort={toggleSort} label={t('review_col_modified')} width="date" />
          <Th width="icon" />
        </>
      }
    >
        {visibleRows.map((row: ReviewTaskDto) => {
          const projectName = projectLabel(row.project, i18n.language) || '—';
          const subjectName = subjectLabel(row, i18n.language);
          const modified = row.modifiedAt ? formatDate(row.modifiedAt, i18n.language) : '—';
          const canPreview = !!row.subjectRaw;
          const isOpen = openRowId === row.id;
          const badge = reviewStatusBadge(row.status);

          return (
            <React.Fragment key={row.id}>
              <tr
                data-row-id={row.id}
                onClick={() => onRowClick(row)}
                className={`cursor-pointer border-l-4 ${rowHoverClass} ${isOpen ? 'bg-surface-subtle border-l-cs-primary' : 'border-l-transparent'}`}
              >
                <Td onClick={e => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(row.id)}
                    onChange={() => toggleSelectRow(row.id)}
                    aria-label={subjectName}
                  />
                </Td>
                <Td>{projectName}</Td>
                <Td>{subjectName}</Td>
                <Td>
                  <StatusBadge tone={badge.tone}>{t(badge.label)}</StatusBadge>
                </Td>
                <Td onClick={e => e.stopPropagation()}>
                  {row.submitter ? (
                    <button
                      onClick={() => filterBySubmitter(row.submitter as string)}
                      className="bg-transparent border-none p-0 text-cs-primary cursor-pointer hover:underline"
                    >
                      {row.submitter}
                    </button>
                  ) : (
                    '—'
                  )}
                </Td>
                <Td className={row.status === 2 ? 'font-semibold text-strong' : ''}>{row.reviewer ?? '—'}</Td>
                <Td>{modified}</Td>
                <Td className="text-right" onClick={e => e.stopPropagation()}>
                  {canPreview && (
                    <IconButton icon={LuEye} label={t('review_view_image')} onClick={() => onPreview(row)} />
                  )}
                </Td>
              </tr>
              {renderRowExpansion && isOpen && (
                <tr data-expansion-row-id={row.id}>
                  <td colSpan={8} className="p-0">
                    {renderRowExpansion(row)}
                  </td>
                </tr>
              )}
            </React.Fragment>
          );
        })}
    </Table>
  );
}
