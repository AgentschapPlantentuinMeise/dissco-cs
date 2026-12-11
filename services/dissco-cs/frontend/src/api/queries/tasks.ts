import { queryOptions } from '@tanstack/react-query';
import { tasksApi } from '../cs-client/tasks';
import { LIVE } from './freshness';

export const taskKeys = {
  all: ['tasks'] as const,
  mine: (userId: number | undefined) => [...taskKeys.all, 'mine', userId] as const,
  detail: (taskId: string | undefined) => [...taskKeys.all, 'detail', taskId] as const,
  stuck: () => [...taskKeys.all, 'stuck'] as const,
};

export const taskQueries = {
  // All of the user's own crowdsourcing tasks, newest first. userId is only part of the key, so
  // another user logging in on the same tab never sees this user's cached list.
  mine: (userId: number | undefined) =>
    queryOptions({
      queryKey: taskKeys.mine(userId),
      queryFn: () => tasksApi.listMine(),
      enabled: !!userId,
      ...LIVE,
    }),

  detail: (taskId: string | undefined) =>
    queryOptions({ queryKey: taskKeys.detail(taskId), queryFn: () => tasksApi.get(taskId!), enabled: !!taskId, ...LIVE }),

  stuck: () => queryOptions({ queryKey: taskKeys.stuck(), queryFn: () => tasksApi.listStuck(), ...LIVE }),
};
