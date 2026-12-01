import { describe, expect, it } from 'vitest';

import { subjectLabel } from '../../../src/pages/review/review-task-label';

describe('subjectLabel', () => {
  it('gives the subject label in the site language, else the task id', () => {
    expect(subjectLabel({ id: 'task-1', subject: { label: { nl: ['Blad 4'] } } }, 'nl')).toBe('Blad 4');
    expect(subjectLabel({ id: 'task-1', subject: {} }, 'nl')).toBe('task-1');
  });
});
