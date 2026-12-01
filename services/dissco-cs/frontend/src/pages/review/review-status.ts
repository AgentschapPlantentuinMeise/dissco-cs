import { StatusBadgeTone } from '../../components/ui/StatusBadge';

/**
 * The badge for a review task's status. Status meanings follow Madoc's own REVIEW_STATUS_MAP
 * (review-listing-page.tsx): 0 = not started, 1 = "todo" (assigned, not picked up yet),
 * 2 = "in_review" (being handled). Blue = being handled, yellow = waiting, grey = not started,
 * so it is clear at a glance who is working on what.
 * @param status the review task's Madoc status (ReviewTaskDto.status)
 * Returns: the translation key and the badge tone.
 */
export function reviewStatusBadge(status: number): { label: string; tone: StatusBadgeTone } {
  switch (status) {
    case 0: return { label: 'review_status_not_started', tone: 'neutral' };
    case 1: return { label: 'review_status_todo', tone: 'waiting' };
    case 2: return { label: 'review_status_in_review', tone: 'active' };
    default: return { label: 'review_status_unknown', tone: 'neutral' };
  }
}
