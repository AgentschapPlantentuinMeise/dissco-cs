import { MadocInternationalString } from '@dissco-cs/shared-types';

export function localeText(label: MadocInternationalString | string | undefined, language: string): string {
  if (!label) return '';
  if (typeof label === 'string') return label;
  const candidate = label[language] || Object.values(label)[0];
  return candidate ? candidate.join(' ') : '';
}

/**
 * A Madoc project's name: its label in the site language, else in its first language, else its
 * slug (the short name in its URL). One rule, so a sorted or searched column matches its text.
 * @param project the project (MadocProjectDto, FormProjectDto, ReviewTaskDto.project, a task's
 * metadata.project), or null/undefined when a task has no project
 * @param language the site language (i18n.language)
 * Returns: the name, or '' when there is no project or it has neither a label nor a slug.
 */
export function projectLabel(project: { label?: MadocInternationalString | string; slug?: string } | null | undefined, language: string): string {
  if (!project) return '';
  return localeText(project.label, language) || project.slug || '';
}
