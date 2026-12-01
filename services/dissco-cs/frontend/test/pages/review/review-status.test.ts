import { describe, expect, it } from 'vitest';

import { reviewStatusBadge } from '../../../src/pages/review/review-status';

describe('reviewStatusBadge', () => {
  it("follows Madoc's review statuses", () => {
    expect(reviewStatusBadge(0)).toEqual({ label: 'review_status_not_started', tone: 'neutral' });
    expect(reviewStatusBadge(1)).toEqual({ label: 'review_status_todo', tone: 'waiting' });
    expect(reviewStatusBadge(2)).toEqual({ label: 'review_status_in_review', tone: 'active' });
  });

  it('shows any other status as unknown', () => {
    expect(reviewStatusBadge(7)).toEqual({ label: 'review_status_unknown', tone: 'neutral' });
  });
});
