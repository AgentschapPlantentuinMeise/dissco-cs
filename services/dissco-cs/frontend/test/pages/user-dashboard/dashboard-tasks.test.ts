import { describe, expect, it } from 'vitest';
import { MyTaskDto } from '@dissco-cs/shared-types';

import {
  filterTasks,
  bestMonth,
  firstContribution,
  monthlyCounts,
  msUntilRelease,
  nextMilestone,
  shareOfTotal,
  sortTasks,
  summarizeTasks,
  taskProjectOptions,
  tasksPerInstitution,
  taskStatusBadge,
} from '../../../src/pages/user-dashboard/dashboard-tasks';

describe('taskStatusBadge', () => {
  it('counts submitted, accepted and 5 as done', () => {
    for (const status of [2, 3, 5]) {
      expect(taskStatusBadge(status)).toEqual({ label: 'my_tasks_status_done', tone: 'done' });
    }
  });

  it('shows a rejected or released task as rejected', () => {
    expect(taskStatusBadge(-1)).toEqual({ label: 'my_tasks_status_rejected', tone: 'rejected' });
  });

  it('shows the rest as still in progress', () => {
    for (const status of [0, 1, 4]) {
      expect(taskStatusBadge(status)).toEqual({ label: 'my_tasks_status_draft', tone: 'waiting' });
    }
  });
});

const fungi = { id: 1, slug: 'fungi' };
const birds = { id: 2, slug: 'birds' };

function task(overrides: Partial<MyTaskDto>): MyTaskDto {
  return { id: 't', name: '', status: 1, subject: 's', subjectParent: null, rootTask: 'r', modifiedAt: 1, project: fungi, ...overrides };
}

describe('summarizeTasks', () => {
  it('removes duplicates and leaves out unstarted and abandoned claims', () => {
    const summary = summarizeTasks([
      task({ id: 'a', subject: 's1' }),
      task({ id: 'a', subject: 's1' }),
      task({ id: 'b', subject: 's2', status: 0 }),
      task({ id: 'c', subject: 's3', status: -1 }),
    ]);
    expect(summary.contributedTasks.map(t => t.id)).toEqual(['a']);
  });

  it('keeps only the latest task per object', () => {
    const summary = summarizeTasks([
      task({ id: 'old', subject: 's1', status: 2, modifiedAt: 100 }),
      task({ id: 'new', subject: 's1', status: 1, modifiedAt: 200 }),
      task({ id: 'other-root', subject: 's1', rootTask: 'r2', status: 2 }),
    ]);
    expect(summary.contributedTasks.map(t => t.id).sort()).toEqual(['new', 'other-root']);
  });

  it('groups saved (1) and done (2, 3, 5) tasks', () => {
    const summary = summarizeTasks([
      task({ id: 'a', subject: 's1', status: 1 }),
      task({ id: 'b', subject: 's2', status: 2 }),
      task({ id: 'c', subject: 's3', status: 3 }),
      task({ id: 'd', subject: 's4', status: 5 }),
    ]);
    expect(summary.savedTasks.map(t => t.id)).toEqual(['a']);
    expect(summary.doneTasks.map(t => t.id)).toEqual(['b', 'c', 'd']);
  });

  it("counts completed tasks like the backend: status 2 and 3 of every task, also an older one of the same object", () => {
    const summary = summarizeTasks([
      task({ id: 'a', subject: 's1', status: 2, modifiedAt: 100 }),
      task({ id: 'b', subject: 's1', status: 3, modifiedAt: 200 }),
      task({ id: 'c', subject: 's2', status: 5 }),
    ]);
    expect(summary.userDoneCount).toBe(2);
  });

  it('counts tasks per project', () => {
    const summary = summarizeTasks([
      task({ id: 'a', subject: 's1' }),
      task({ id: 'b', subject: 's2' }),
      task({ id: 'c', subject: 's3', project: birds }),
      task({ id: 'd', subject: 's4', project: null }),
    ]);
    expect(summary.projectCount).toBe(2);
    expect(summary.projectTaskCounts.map(({ id, value }) => ({ id, value }))).toEqual([
      { id: '1', value: 2 },
      { id: '2', value: 1 },
    ]);
  });
});

describe('shareOfTotal', () => {
  it('gives the share as a fraction, or null without site total', () => {
    expect(shareOfTotal(1, 3)).toBeCloseTo(1 / 3);
    expect(shareOfTotal(5, 0)).toBeNull();
  });
});

const herbs = { id: 3, slug: 'herbs', label: { nl: ['Kruiden'], en: ['Herbs'] } };
const list = [
  task({ id: 'a', name: 'Jan: Etiket 12', modifiedAt: 300, project: fungi }),
  task({ id: 'b', name: 'Jan: Brief 4', modifiedAt: 100, project: herbs }),
  task({ id: 'c', name: 'Jan: Album 7', modifiedAt: 200, project: birds }),
];

describe('filterTasks', () => {
  it('searches the task name and the project name, ignoring case', () => {
    expect(filterTasks(list, { query: 'brief', projectId: '' }, 'nl', 'Jan').map(t => t.id)).toEqual(['b']);
    expect(filterTasks(list, { query: 'KRUID', projectId: '' }, 'nl', 'Jan').map(t => t.id)).toEqual(['b']);
  });

  it("does not match the user's own name in the prefix", () => {
    expect(filterTasks(list, { query: 'jan', projectId: '' }, 'nl', 'Jan')).toEqual([]);
  });

  it('keeps only the chosen project, combined with the search', () => {
    expect(filterTasks(list, { query: '', projectId: '2' }, 'nl', 'Jan').map(t => t.id)).toEqual(['c']);
    expect(filterTasks(list, { query: 'etiket', projectId: '2' }, 'nl', 'Jan')).toEqual([]);
  });

  it('gives everything without a filter', () => {
    expect(filterTasks(list, { query: '  ', projectId: '' }, 'nl', 'Jan')).toHaveLength(3);
  });
});

describe('sortTasks', () => {
  it('puts the most recently modified first by default', () => {
    expect(sortTasks(list, 'date', 'nl', 'Jan').map(t => t.id)).toEqual(['a', 'c', 'b']);
  });

  it('sorts by task name without the prefix, and by project name', () => {
    expect(sortTasks(list, 'name', 'nl', 'Jan').map(t => t.id)).toEqual(['c', 'b', 'a']);
    expect(sortTasks(list, 'project', 'nl', 'Jan').map(t => t.id)).toEqual(['c', 'a', 'b']);
  });

  it('leaves the original list alone', () => {
    sortTasks(list, 'name', 'nl', 'Jan');
    expect(list.map(t => t.id)).toEqual(['a', 'b', 'c']);
  });

  it('turns around with the other direction', () => {
    expect(sortTasks(list, 'date', 'nl', 'Jan', 'asc').map(t => t.id)).toEqual(['b', 'c', 'a']);
    expect(sortTasks(list, 'name', 'nl', 'Jan', 'desc').map(t => t.id)).toEqual(['a', 'b', 'c']);
  });

  it('puts tasks without a date or project last, in both directions', () => {
    const withEmpty = [...list, task({ id: 'x', modifiedAt: null, project: null })];
    expect(sortTasks(withEmpty, 'date', 'nl', 'Jan').at(-1)?.id).toBe('x');
    expect(sortTasks(withEmpty, 'project', 'nl', 'Jan', 'desc').at(-1)?.id).toBe('x');
  });
});

describe('taskProjectOptions', () => {
  it('gives each project once, by name, in the site language', () => {
    expect(taskProjectOptions([...list, list[0]], 'en')).toEqual([
      { id: '2', name: 'birds' },
      { id: '1', name: 'fungi' },
      { id: '3', name: 'Herbs' },
    ]);
  });
});

// Local dates, so the months do not shift with the time zone the tests run in.
const at = (year: number, month: number, day = 15) => new Date(year, month, day).getTime();
const now = new Date(2026, 9, 21);

describe('monthlyCounts', () => {
  it('gives the last 12 months, oldest first, the current one included', () => {
    const months = monthlyCounts([], now);
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ year: 2025, month: 10, count: 0 });
    expect(months[11]).toEqual({ year: 2026, month: 9, count: 0 });
  });

  it('counts tasks in their month and leaves out older or undated ones', () => {
    const months = monthlyCounts(
      [
        task({ id: 'a', modifiedAt: at(2026, 9, 1) }),
        task({ id: 'b', modifiedAt: at(2026, 9, 20) }),
        task({ id: 'c', modifiedAt: at(2025, 10, 30) }),
        task({ id: 'd', modifiedAt: at(2025, 9, 31) }),
        task({ id: 'e', modifiedAt: null }),
      ],
      now
    );
    expect(months[11].count).toBe(2);
    expect(months[0].count).toBe(1);
    expect(months.reduce((sum, m) => sum + m.count, 0)).toBe(3);
  });
});

describe('bestMonth', () => {
  it('takes the month with the most tasks, the latest on a tie', () => {
    const months = [
      { year: 2026, month: 1, count: 4 },
      { year: 2026, month: 2, count: 1 },
      { year: 2026, month: 3, count: 4 },
    ];
    expect(bestMonth(months)).toEqual({ year: 2026, month: 3, count: 4 });
  });

  it('gives null without any task', () => {
    expect(bestMonth([{ year: 2026, month: 1, count: 0 }])).toBeNull();
  });
});

describe('firstContribution', () => {
  it('gives the earliest date, or null without dates', () => {
    expect(firstContribution([task({ modifiedAt: 300 }), task({ modifiedAt: 100 }), task({ modifiedAt: null })])).toBe(100);
    expect(firstContribution([task({ modifiedAt: null })])).toBeNull();
  });
});

describe('nextMilestone', () => {
  it('steps through 10, 25, 50, 100, 250, 500, 1000', () => {
    expect(nextMilestone(0)).toEqual({ previous: 0, next: 10 });
    expect(nextMilestone(10)).toEqual({ previous: 10, next: 25 });
    expect(nextMilestone(42)).toEqual({ previous: 25, next: 50 });
    expect(nextMilestone(999)).toEqual({ previous: 500, next: 1000 });
  });

  it('goes on per thousand', () => {
    expect(nextMilestone(1000)).toEqual({ previous: 1000, next: 2000 });
    expect(nextMilestone(2345)).toEqual({ previous: 2000, next: 3000 });
  });
});

describe('tasksPerInstitution', () => {
  it('counts per linked institution, the most first, and leaves out projects without one', () => {
    const counts = tasksPerInstitution(
      [
        task({ id: 'a', project: fungi }),
        task({ id: 'b', project: birds }),
        task({ id: 'c', project: birds }),
        task({ id: 'd', project: herbs }),
        task({ id: 'e', project: null }),
      ],
      { fungi: 7, birds: 9 }
    );
    expect(counts).toEqual([
      { institutionId: 9, count: 2 },
      { institutionId: 7, count: 1 },
    ]);
  });
});

describe('msUntilRelease', () => {
  const now = new Date('2026-11-27T12:00:00Z');
  const hour = 60 * 60 * 1000;

  it('gives the 48 hours after the last change', () => {
    expect(msUntilRelease(now.getTime(), now)).toBe(48 * hour);
    expect(msUntilRelease(now.getTime() - 2 * hour, now)).toBe(46 * hour);
  });

  it('never goes below 0 once the time is up', () => {
    expect(msUntilRelease(now.getTime() - 50 * hour, now)).toBe(0);
  });
});
