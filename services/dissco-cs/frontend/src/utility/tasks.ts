import { CLAIM_EXPIRY_HOURS, MadocCrowdsourcingTaskDto, MyTaskDto } from '@dissco-cs/shared-types';
import { parseUrn } from './madoc-ids';

// Helpers for a volunteer's tasks: name, link, reservation time and the latest task per object.

/**
 * A task's name without the "<user name>: " prefix Madoc puts in front of every claimed task.
 * @param task the task, Madoc's (MadocCrowdsourcingTaskDto) or our own (MyTaskDto)
 * @param userName the name of the user the task belongs to
 * Returns: the name to show, or '' when the task has none.
 */
export function taskDisplayName(task: { name?: string }, userName: string): string {
  const prefix = userName + ': ';
  const name = task.name ?? '';
  return name.startsWith(prefix) ? name.slice(prefix.length) : name;
}

type TaskLinkInput = {
  id: string;
  subject?: string | null;
  subjectParent?: string | null;
  projectSlug?: string;
};

function taskLink({ id, subject, subjectParent, projectSlug }: TaskLinkInput): string {
  if (!projectSlug || !subject) return `/tasks/${id}`;
  const parsedSubject = parseUrn(subject);
  if (!parsedSubject) return `/tasks/${id}`;
  if (parsedSubject.type === 'manifest') {
    return `/explore/${projectSlug}/manifests/${parsedSubject.id}/annotate`;
  }
  if (parsedSubject.type === 'canvas' && subjectParent) {
    const parsedParent = parseUrn(subjectParent);
    if (parsedParent && parsedParent.type === 'manifest') {
      return `/explore/${projectSlug}/manifests/${parsedParent.id}/annotate`;
    }
  }
  return `/tasks/${id}`;
}

export function buildTaskLink(task: MadocCrowdsourcingTaskDto): string {
  return taskLink({ id: task.id, subject: task.subject, subjectParent: task.subject_parent, projectSlug: task.metadata?.project?.slug });
}

export function buildMyTaskLink(task: MyTaskDto): string {
  return taskLink({ id: task.id, subject: task.subject, subjectParent: task.subjectParent, projectSlug: task.project?.slug });
}

/**
 * How long a saved task stays reserved for the user: the backend releases it CLAIM_EXPIRY_HOURS
 * after its last change, and saving again starts that time over.
 * @param modifiedAt the task's last change, in milliseconds since 1970 (MyTaskDto.modifiedAt)
 * @param now the current time, a parameter so it can be tested
 * Returns: the milliseconds left, never below 0.
 */
export function msUntilRelease(modifiedAt: number, now: Date): number {
  return Math.max(0, modifiedAt + CLAIM_EXPIRY_HOURS * 60 * 60 * 1000 - now.getTime());
}

/**
 * The user's tasks with one per object (subject + root task), the most recently modified one:
 * Madoc keeps a new task when the same object is claimed again, and its list can repeat a task.
 * Unstarted (0) and abandoned (-1) claims are left out.
 * @param tasks the user's tasks (tasksApi.listMine)
 * Returns: the remaining tasks, in the order their object first appears.
 */
export function latestTaskPerObject(tasks: MyTaskDto[]): MyTaskDto[] {
  const latest = new Map<string, MyTaskDto>();
  for (const task of tasks) {
    if (task.status === 0 || task.status === -1) continue;
    const key = `${task.subject ?? task.id}|${task.rootTask ?? ''}`;
    const existing = latest.get(key);
    if (!existing || (task.modifiedAt ?? '') > (existing.modifiedAt ?? '')) {
      latest.set(key, task);
    }
  }
  return Array.from(latest.values());
}
