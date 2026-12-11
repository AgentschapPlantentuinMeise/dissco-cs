import { ReviewTaskDto } from '@dissco-cs/shared-types';
import { localeText } from '../../utility/localized-text';

/**
 * The name of the object a review task is about (a canvas or manifest): its label in the site
 * language, else the task id. One rule for the table, the search, the sort and the preview.
 * @param task the review task (ReviewTaskDto)
 * @param language the site language (i18n.language)
 * Returns: the name.
 */
export function subjectLabel(task: Pick<ReviewTaskDto, 'id' | 'subject'>, language: string): string {
  return localeText(task.subject.label, language) || task.id;
}
