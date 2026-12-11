import { describe, expect, it } from 'vitest';
import { MadocCrowdsourcingTaskDto, MyTaskDto } from '@dissco-cs/shared-types';

import { latestTaskPerObject, msUntilRelease, taskDisplayName } from '../../src/utility/tasks';

function madocTask(name: string | undefined): MadocCrowdsourcingTaskDto {
  return { id: 't', status: 1, name };
}

describe('taskDisplayName', () => {
  it("strips the user's own prefix, and only that", () => {
    expect(taskDisplayName(madocTask('Jan: Etiket 12'), 'Jan')).toBe('Etiket 12');
    expect(taskDisplayName(madocTask('Piet: Etiket 12'), 'Jan')).toBe('Piet: Etiket 12');
    expect(taskDisplayName(madocTask(undefined), 'Jan')).toBe('');
  });
});

function task(overrides: Partial<MyTaskDto>): MyTaskDto {
  return { id: 't', name: '', status: 1, subject: 's', subjectParent: null, rootTask: 'r', modifiedAt: 1, project: null, ...overrides };
}

describe('latestTaskPerObject', () => {
  it('shows a task that Madoc lists twice only once', () => {
    expect(latestTaskPerObject([task({ id: 'a' }), task({ id: 'a' })]).map(t => t.id)).toEqual(['a']);
  });

  it('keeps the most recently modified task of an object, per project (root task)', () => {
    const tasks = latestTaskPerObject([
      task({ id: 'old', modifiedAt: 100 }),
      task({ id: 'new', modifiedAt: 200 }),
      task({ id: 'other-project', rootTask: 'r2' }),
    ]);
    expect(tasks.map(t => t.id)).toEqual(['new', 'other-project']);
  });

  it('leaves out unstarted (0) and abandoned (-1) claims', () => {
    expect(latestTaskPerObject([task({ id: 'a', status: 0 }), task({ id: 'b', subject: 's2', status: -1 })])).toEqual([]);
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
