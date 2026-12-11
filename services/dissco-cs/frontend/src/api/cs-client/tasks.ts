import { csFetch, csFetchField } from './request';
import { urlPath } from '../url';
import { MadocCrowdsourcingTaskDto, MyTaskDto } from '@dissco-cs/shared-types';

export const tasksApi = {
  /**
   * All of the caller's own volunteer tasks on this site, in one go, with only the fields the
   * dashboard uses.
   * Input: none; the user comes from the login.
   * Who: logged-in user.
   * Returns: MyTaskDto[], newest first.
   */
  listMine: () => csFetchField<MyTaskDto[]>('/tasks/mine', 'tasks'),

  /**
   * One task with its details, asked as the caller.
   * @param taskId Madoc task id
   * Who: logged-in user who may see the task (Madoc decides).
   * Returns: the task; Madoc's status passed through unchanged.
   */
  get: (taskId: string) => csFetch<{ id: string; status: number; state?: { revisionId?: string } }>(urlPath`/tasks/${taskId}`),

  /**
   * Changes a task through Madoc's generic tasks API, as the caller.
   * @param taskId Madoc task id
   * @param task the fields to change, passed on unchecked: { status, status_text } -- status 1 in
   *   progress, 2 submitted, -1 abandoned
   * Who: the task's assignee (Madoc decides).
   * Returns: nothing; Madoc's status passed through unchanged.
   */
  update: (taskId: string, task: Record<string, unknown>) =>
    csFetch<void>(urlPath`/tasks/${taskId}`, { method: 'PATCH', body: JSON.stringify(task) }),

  /**
   * Tasks that block a manifest for other volunteers: claimed but never started (status 0), or in
   * progress (status 1) without activity for a while. Plus manifests stuck on "max contributors"
   * while none of their claims is still active.
   * Input: none.
   * Who: site admin.
   * Returns: { tasks, manifestCounters }.
   */
  listStuck: () => csFetch<{ tasks: MadocCrowdsourcingTaskDto[]; manifestCounters: MadocCrowdsourcingTaskDto[] }>('/tasks/stuck'),

  /**
   * Releases a stuck task: sets it to abandoned (-1), so the manifest is free again.
   * @param taskId Madoc task id (from listStuck().tasks)
   * Who: site admin.
   * Returns: true.
   */
  release: (taskId: string) => csFetchField<boolean>(urlPath`/tasks/${taskId}/release`, 'released', { method: 'POST' }),

  /**
   * Recounts a manifest's contributors and reopens it (status 1) when there is room again --
   * Madoc only recounts on a new claim, never on a release.
   * @param containerId the manifest task's id (from listStuck().manifestCounters)
   * Who: site admin.
   * Returns: true when it was reopened; false when nothing had to change.
   */
  resyncManifest: (containerId: string) =>
    csFetchField<boolean>(urlPath`/tasks/manifests/${containerId}/resync`, 'resynced', { method: 'POST' }),
};
