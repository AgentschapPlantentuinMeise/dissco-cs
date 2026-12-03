import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MyTaskDto } from '@dissco-cs/shared-types';
import { HrefLink } from '../../utility/href-link';
import { buildMyTaskLink } from '../../utility/build-task-link';
import { formatTimeAgo, formatTimeUntil } from '../../utility/format-date';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { TaskRevisionView } from './TaskRevisionView';
import { LuEye } from 'react-icons/lu';
import { ImagePreviewPopup } from '../../components/iiif/ImagePreviewPopup';
import { msUntilRelease, TaskSort, TaskTab, taskProjectName, taskStatusBadge } from './dashboard-tasks';
import { SortState } from '../../utility/table-sort';
import { taskDisplayName } from '../../utility/task-display-name';
import { rowHoverClass, rowNameLinkClass } from '../../components/ui/list-styles';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { SortableTh, Table, Td, Th } from '../../components/ui/Table';

// One page of the user's tasks. Saved tasks link to the annotate page (which returns here after
// saving) and can be released; done tasks open a read-only view of what was submitted.
export function TaskTable({ tasks, userName, variant, onRelease, sort, onSort }: {
  tasks: MyTaskDto[];
  userName: string;
  variant: TaskTab;
  onRelease?: (task: MyTaskDto) => void;
  sort: SortState<TaskSort>;
  onSort: (column: TaskSort) => void;
}) {
  const { t, i18n } = useTranslation('dissco-cs');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [previewTask, setPreviewTask] = useState<MyTaskDto | null>(null);
  const columnCount = 5;

  return (
    <>
      <Table
        stackOnPhone
        head={
          <>
            <SortableTh column="name" sort={sort} onSort={onSort} label={t('my_tasks_col_task')} />
            <SortableTh column="project" sort={sort} onSort={onSort} label={t('my_tasks_col_project')} className="w-[30%]" />
            <Th width="status">{t('my_tasks_col_status')}</Th>
            <SortableTh column="date" sort={sort} onSort={onSort} label={t('my_tasks_col_modified')} width="date" />
            <Th width="icon" />
          </>
        }
      >
        {tasks.map(task => {
          const displayName = taskDisplayName(task, userName);
          const badge = taskStatusBadge(task.status);
          const isExpanded = expandedId === task.id;
          return (
            <React.Fragment key={task.id}>
              <tr className={rowHoverClass}>
                <Td>
                  {variant === 'done' ? (
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : task.id)}
                      className={`bg-transparent border-0 p-0 text-left cursor-pointer ${rowNameLinkClass}`}
                    >
                      {displayName}
                    </button>
                  ) : (
                    <HrefLink
                      href={buildMyTaskLink(task)}
                      state={{ returnTo: '/my-dashboard' }}
                      className={rowNameLinkClass}
                    >
                      {displayName}
                    </HrefLink>
                  )}
                </Td>
                <Td className="max-[600px]:text-[0.8rem]">{taskProjectName(task, i18n.language) || '—'}</Td>
                <Td>
                  <StatusBadge tone={badge.tone}>{t(badge.label)}</StatusBadge>
                </Td>
                <Td className="whitespace-nowrap max-[600px]:text-[0.8rem]">
                  {task.modifiedAt ? formatTimeAgo(new Date(task.modifiedAt).toISOString(), i18n.language) : '—'}
                  {variant === 'saved' && task.modifiedAt && (
                    <span className="block text-[0.78rem] text-muted">
                      {t('my_tasks_releases_in', { time: formatTimeUntil(msUntilRelease(task.modifiedAt, new Date()), i18n.language) })}
                    </span>
                  )}
                </Td>
                <Td className="text-right max-[600px]:text-left">
                  {variant === 'saved' && onRelease && (
                    <Button variant="secondary" size="sm" onClick={() => onRelease(task)}>
                      {t('my_tasks_release')}
                    </Button>
                  )}
                  {variant === 'done' && task.subject && (
                    <IconButton icon={LuEye} label={t('review_view_image')} onClick={() => setPreviewTask(task)} />
                  )}
                </Td>
              </tr>
              {variant === 'done' && isExpanded && (
                <tr className="bg-surface-subtle">
                  <Td colSpan={columnCount}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[0.8rem] font-semibold text-strong">{displayName}</span>
                      <Button variant="text" size="sm" onClick={() => setExpandedId(null)}>
                        {t('review_detail_close')}
                      </Button>
                    </div>
                    <TaskRevisionView taskId={task.id} />
                  </Td>
                </tr>
              )}
            </React.Fragment>
          );
        })}
      </Table>
      {previewTask?.subject && (
        <ImagePreviewPopup
          subject={previewTask.subject}
          label={previewTask.name}
          onClose={() => setPreviewTask(null)}
        />
      )}
    </>
  );
}
