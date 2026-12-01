import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MyTaskDto } from '@dissco-cs/shared-types';
import { feedbackQueries } from '../../api/queries/feedback';
import { forumQueries } from '../../api/queries/forum';
import { projectKeys, projectQueries } from '../../api/queries/projects';
import { institutionQueries } from '../../api/queries/institutions';
import { taskKeys, taskQueries } from '../../api/queries/tasks';
import { statsQueries } from '../../api/queries/stats';
import { tasksApi } from '../../api/cs-client/tasks';
import { useCurrentUser } from '../../hooks/use-current-user';
import { useNavItems } from '../../hooks/use-nav-items';
import { TABLE_PAGE_SIZE, pageCount, pageSlice, parsePageParam } from '../../utility/paging';
import { nextSort, SortDir, SortState } from '../../utility/table-sort';
import {
  filterTasks,
  firstContribution,
  monthlyCounts,
  shareOfTotal,
  sortTasks,
  summarizeTasks,
  TASK_SORT_FIRST_DIR,
  TASK_SORTS,
  TaskSort,
  TaskTab,
  taskProjectOptions,
  tasksPerInstitution,
} from './dashboard-tasks';
import { loadState } from '../../api/query-state';

// The personal dashboard's data and state. The task list's tab, search, project, sort and page
// live in the URL, like the overviews' page: opening a task and coming back keeps the list as it was.
export function useUserDashboard() {
  const { i18n } = useTranslation('dissco-cs');
  const user = useCurrentUser();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [releaseTarget, setReleaseTarget] = useState<MyTaskDto | null>(null);
  const [openThreadId, setOpenThreadId] = useState<number | null>(null);

  const { mutate: releaseTask } = useMutation({
    mutationFn: (task: MyTaskDto) => tasksApi.update(task.id, { status: -1, status_text: 'abandoned' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.all });
      queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
    meta: { errorMessage: 'error_release_failed' },
  });

  const tasksQuery = useQuery(taskQueries.mine(user?.id));

  // taskQueries.mine only holds the user's own tasks, so the site-wide total comes from the
  // backend-computed stats instead, same as the homepage banner. Without polling: a newer total
  // would only shift one percentage in the opening line.
  const { data: siteStats } = useQuery(statsQueries.site());

  const { isActive } = useNavItems();
  const institutionsActive = isActive('institutions');
  const { data: unansweredCount = 0 } = useQuery({
    ...forumQueries.counts(),
    select: counts => counts.unanswered,
    enabled: !!user && isActive('forum'),
  });
  const { data: institutionLinks } = useQuery({ ...projectQueries.institutionLinks(), enabled: institutionsActive });
  const { data: institutions } = useQuery({ ...institutionQueries.active(), enabled: institutionsActive });

  const feedbackQuery = useQuery({ ...feedbackQueries.threads(), enabled: !!user });
  const feedbackThreads = feedbackQuery.data ?? [];

  const tab: TaskTab = searchParams.get('tab') === 'done' ? 'done' : 'saved';
  const query = searchParams.get('q') ?? '';
  const projectId = searchParams.get('project') ?? '';
  const sortParam = searchParams.get('sort') as TaskSort | null;
  const sortKey: TaskSort = sortParam && TASK_SORTS.includes(sortParam) ? sortParam : 'date';
  const dirParam = searchParams.get('dir');
  const sortDir: SortDir = dirParam === 'asc' || dirParam === 'desc' ? dirParam : TASK_SORT_FIRST_DIR[sortKey];
  const sort: SortState<TaskSort> = { key: sortKey, dir: sortDir };

  // Every change but the page itself starts the list again on page 1. Typing in the search box
  // replaces the history entry, so the back button does not step through every letter.
  const setParam = (key: string, value: string, { replace = false } = {}) => {
    setSearchParams(
      params => {
        if (value) params.set(key, value);
        else params.delete(key);
        if (key !== 'page') params.delete('page');
        return params;
      },
      { replace }
    );
  };

  // Only what differs from the default goes in the URL: no column for 'date', no direction when it
  // is the column's first one. Sorting starts the list again on page 1 too.
  const setSort = (next: SortState<TaskSort>) => {
    setSearchParams(params => {
      if (next.key === 'date') params.delete('sort');
      else params.set('sort', next.key);
      if (next.dir === TASK_SORT_FIRST_DIR[next.key]) params.delete('dir');
      else params.set('dir', next.dir);
      params.delete('page');
      return params;
    });
  };

  const userName = user?.name ?? '';
  const summary = summarizeTasks(tasksQuery.data ?? []);
  const tabTasks = tab === 'saved' ? summary.savedTasks : summary.doneTasks;
  const shownTasks = sortTasks(filterTasks(tabTasks, { query, projectId }, i18n.language, userName), sort.key, i18n.language, userName, sort.dir);
  const totalPages = pageCount(shownTasks.length, TABLE_PAGE_SIZE);
  // Capped on render, not written back: while loading there is one page only.
  const page = Math.min(parsePageParam(searchParams.get('page')), totalPages);

  const helpedCounts = tasksPerInstitution(summary.doneTasks, institutionLinks ?? {});
  // Only institutions that are still active; a count for one that was switched off is left out.
  const helpedInstitutions = helpedCounts.flatMap(({ institutionId, count }) => {
    const institution = institutions?.find(candidate => candidate.id === institutionId);
    return institution ? [{ institution, count }] : [];
  });
  // Left out with the Institutions page switched off, and when every institution the user helped
  // has been switched off since: the section would then say "no institutions yet", which is untrue.
  const showInstitutions = institutionsActive && (helpedCounts.length === 0 || !institutions || helpedInstitutions.length > 0);

  return {
    user,
    summary,
    share: shareOfTotal(summary.userDoneCount, siteStats?.tasksCompleted ?? 0),
    tasksLoad: loadState(tasksQuery),
    list: {
      tab,
      setTab: (next: TaskTab) => setParam('tab', next === 'done' ? 'done' : ''),
      query,
      setQuery: (value: string) => setParam('q', value, { replace: true }),
      projectId,
      setProjectId: (value: string) => setParam('project', value),
      projectOptions: taskProjectOptions(summary.contributedTasks, i18n.language),
      sort,
      // A click on a column header.
      toggleSort: (key: TaskSort) => setSort(nextSort(sort, key, TASK_SORT_FIRST_DIR[key])),
      // The sort list on a phone, where the headers are hidden: a column in its first direction.
      setSortColumn: (key: TaskSort) => setSort({ key, dir: TASK_SORT_FIRST_DIR[key] }),
      tasks: pageSlice(shownTasks, page, TABLE_PAGE_SIZE),
      total: shownTasks.length,
      tabTotal: tabTasks.length,
      page,
      totalPages,
      setPage: (value: number) => setParam('page', value > 1 ? String(value) : ''),
    },
    year: {
      months: monthlyCounts(summary.doneTasks, new Date()),
      first: firstContribution(summary.contributedTasks),
      doneCount: summary.doneTasks.length,
    },
    helpedInstitutions,
    showInstitutions,
    unansweredCount,
    feedback: {
      threads: feedbackThreads,
      load: loadState(feedbackQuery),
      unread: feedbackThreads.reduce((sum, thread) => sum + thread.unreadCount, 0),
      openThreadId,
      toggleThread: (id: number) => setOpenThreadId(current => (current === id ? null : id)),
    },
    release: {
      target: releaseTarget,
      ask: setReleaseTarget,
      confirm: () => {
        if (releaseTarget) releaseTask(releaseTarget);
        setReleaseTarget(null);
      },
      cancel: () => setReleaseTarget(null),
    },
  };
}

export type UserDashboardState = ReturnType<typeof useUserDashboard>;
