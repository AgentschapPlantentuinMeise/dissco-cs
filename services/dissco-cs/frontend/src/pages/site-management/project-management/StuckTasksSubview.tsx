import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { taskKeys, taskQueries } from '../../../api/queries/tasks';
import { projectKeys } from '../../../api/queries/projects';
import { tasksApi } from '../../../api/cs-client/tasks';
import { projectsApi } from '../../../api/cs-client/projects';
import { HrefLink } from '../../../utility/href-link';
import { buildTaskLink } from '../../../utility/build-task-link';
import { localeText, projectLabel } from '../../../utility/locale-text';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { Button } from '../../../components/ui/Button';
import { MadocCrowdsourcingTaskDto } from '@dissco-cs/shared-types';
import { reportClientError } from '../../../api/cs-client/client-errors';
import { rowHoverClass, rowNameLinkClass } from '../../../components/ui/list-styles';
import { Table, Td, Th } from '../../../components/ui/Table';
import { loadState } from '../../../api/query-state';
import { LoadingText } from '../../../components/layout/LoadingText';
import { SectionLoadError } from '../../../components/layout/SectionLoadError';
import { EmptyText } from '../../../components/layout/EmptyText';
import { formatDate } from '../../../utility/format-date';

function statusLabelKey(status: number): string {
  return status === 0 ? 'sm_stuck_tasks_status_not_started' : 'sm_stuck_tasks_status_in_progress';
}

export function StuckTasksSubview() {
  const { t, i18n } = useTranslation('dissco-cs');
  const queryClient = useQueryClient();
  const stuckQuery = useQuery(taskQueries.stuck());
  const { data } = stuckQuery;
  const load = loadState(stuckQuery);
  const [confirmTask, setConfirmTask] = useState<MadocCrowdsourcingTaskDto | null>(null);

  const tasks = (data?.tasks ?? []).slice().sort((a, b) => (a.modified_at ?? 0) - (b.modified_at ?? 0));
  const manifestCounters = (data?.manifestCounters ?? []).slice().sort((a, b) => (a.modified_at ?? 0) - (b.modified_at ?? 0));

  // Progress (available manifests) and every task list, this stuck list included.
  const onWritten = () => {
    queryClient.invalidateQueries({ queryKey: projectKeys.all });
    return queryClient.invalidateQueries({ queryKey: taskKeys.all });
  };

  const release = useMutation({
    mutationFn: async (task: MadocCrowdsourcingTaskDto) => {
      await tasksApi.release(task.id);
      const projectId = task.metadata?.project?.id;
      const manifestId = task.metadata?.subject?.id;
      if (projectId && manifestId) {
        // Best effort: Madoc only recounts a manifest's volunteers on a new claim, not on a release
        // (the annotate page does the same after a release, see use-task-claim).
        await projectsApi.resyncClaim(projectId, manifestId).catch(err => reportClientError(err, 'action'));
      }
    },
    onSuccess: onWritten,
    meta: { errorMessage: 'error_release_failed' },
  });

  const resync = useMutation({
    mutationFn: (counter: MadocCrowdsourcingTaskDto) => tasksApi.resyncManifest(counter.id),
    onSuccess: onWritten,
    meta: { errorMessage: 'error_generic' },
  });

  const isReleasing = (task: MadocCrowdsourcingTaskDto) => release.isPending && release.variables?.id === task.id;
  const isResyncing = (counter: MadocCrowdsourcingTaskDto) => resync.isPending && resync.variables?.id === counter.id;

  return (
    <div>
      <p className="text-sm text-muted mb-6">{t('sm_stuck_tasks_intro')}</p>

      {load === 'loading' && <LoadingText />}
      {load === 'failed' && <SectionLoadError />}

      {load === 'ready' && tasks.length === 0 && manifestCounters.length === 0 && (
        <EmptyText>{t('sm_stuck_tasks_empty')}</EmptyText>
      )}

      {tasks.length > 0 && (
        <Table className="mb-8" head={<>
                <Th>{t('sm_stuck_tasks_col_manifest')}</Th>
                <Th className="w-[20%]">{t('sm_stuck_tasks_col_project')}</Th>
                <Th className="w-[15%]">{t('sm_stuck_tasks_col_assignee')}</Th>
                <Th width="status">{t('sm_stuck_tasks_col_status')}</Th>
                <Th width="date">{t('sm_stuck_tasks_col_modified')}</Th>
                <Th width="button" />
              </>}>
              {tasks.map(task => {
                const manifestLabel = localeText(task.metadata?.subject?.label, i18n.language) || task.subject || task.id;
                const projectName = projectLabel(task.metadata?.project, i18n.language) || '—';
                const modified = task.modified_at ? formatDate(task.modified_at, i18n.language) : '—';
                return (
                  <tr key={task.id} className={rowHoverClass}>
                    <Td>
                      <HrefLink href={buildTaskLink(task)} className={rowNameLinkClass}>
                        {manifestLabel}
                      </HrefLink>
                    </Td>
                    <Td>{projectName}</Td>
                    <Td>
                      {task.assignee?.name ?? '—'}
                    </Td>
                    <Td>
                      {t(statusLabelKey(task.status))}
                    </Td>
                    <Td>{modified}</Td>
                    <Td className="text-right whitespace-nowrap">
                      <Button variant="text" size="sm" onClick={() => setConfirmTask(task)} loading={isReleasing(task)}>
                        {t('sm_stuck_tasks_release')}
                      </Button>
                    </Td>
                  </tr>
                );
              })}
            </Table>
      )}

      {manifestCounters.length > 0 && (
        <>
          <h2 className="text-xl text-cs-primary mb-2">{t('sm_stuck_tasks_counters_title')}</h2>
          <p className="text-sm text-muted mb-4">{t('sm_stuck_tasks_counters_intro')}</p>
          <Table head={<>
                  <Th>{t('sm_stuck_tasks_col_manifest')}</Th>
                  <Th className="w-[20%]">{t('sm_stuck_tasks_col_project')}</Th>
                  <Th width="count">{t('sm_stuck_tasks_col_count')}</Th>
                  <Th width="date">{t('sm_stuck_tasks_col_modified')}</Th>
                  <Th width="button" />
                </>}>
                {manifestCounters.map(counter => {
                  const manifestLabel = counter.name || counter.subject || counter.id;
                  const projectName = projectLabel(counter.metadata?.project, i18n.language) || '—';
                  const modified = counter.modified_at ? formatDate(counter.modified_at, i18n.language) : '—';
                  return (
                    <tr key={counter.id} className={rowHoverClass}>
                      <Td>
                        <HrefLink href={buildTaskLink(counter)} className={rowNameLinkClass}>
                          {manifestLabel}
                        </HrefLink>
                      </Td>
                      <Td>{projectName}</Td>
                      <Td>
                        {counter.validCount} / {counter.maxContributors}
                      </Td>
                      <Td>{modified}</Td>
                      <Td className="text-right whitespace-nowrap">
                        <Button variant="text" size="sm" onClick={() => resync.mutate(counter)} loading={isResyncing(counter)}>
                          {t('sm_stuck_tasks_resync')}
                        </Button>
                      </Td>
                    </tr>
                  );
                })}
              </Table>
        </>
      )}

      {confirmTask && (
        <ConfirmDialog
          title={t('sm_stuck_tasks_release_confirm_title')}
          message={t('sm_stuck_tasks_release_confirm', {
            date: confirmTask.modified_at ? formatDate(confirmTask.modified_at, i18n.language) : '—',
          })}
          confirmLabel={t('sm_stuck_tasks_release')}
          cancelLabel={t('common_cancel')}
          onConfirm={() => {
            setConfirmTask(null);
            release.mutate(confirmTask);
          }}
          onCancel={() => setConfirmTask(null)}
        />
      )}
    </div>
  );
}
