import { MadocDbPools } from './pools.js';

export type ExpiredClaim = {
  taskId: string;
  siteId: number;
  // The task above the claim: the manifest task, which may stay marked full after the release.
  parentTaskId: string | null;
};

// Reads Madoc's own tables directly (read-only): the task list API leaves out parent_task, and one
// query covers every site at once instead of one API call per project.
export class ClaimExpiryRepository {
  constructor(private readonly pools: MadocDbPools) {}

  // Volunteer tasks still claimed (0 opened, 1 saved) and unchanged since the cutoff, in projects
  // that are running (Madoc project status 1 or 2, the same choice as Madoc's own expiry job).
  async findExpiredClaims(cutoff: Date): Promise<ExpiredClaim[]> {
    // Two schemas without cross-schema grants (see pools.ts): projects first, then their tasks.
    const projects = await this.pools.madocTs.query<{ task_id: string; site_id: number }>(
      `SELECT task_id, site_id FROM ${this.pools.madocTsSchema}.iiif_project WHERE status IN (1, 2)`
    );
    const siteByRootTask = new Map(projects.rows.map(row => [row.task_id, row.site_id]));
    if (siteByRootTask.size === 0) {
      return [];
    }

    // modified_at is a timestamp without time zone in UTC; the ISO string compares the same way
    // as created_at in honour-board.repository.ts.
    const { rows } = await this.pools.tasksApi.query<{ id: string; root_task: string; parent_task: string | null }>(
      `
        SELECT id, root_task, parent_task
        FROM ${this.pools.tasksApiSchema}.tasks
        WHERE type = 'crowdsourcing-task'
          AND status IN (0, 1)
          AND modified_at < $1
          AND root_task = ANY($2::uuid[])
      `,
      [cutoff.toISOString(), [...siteByRootTask.keys()]]
    );

    return rows.flatMap(row => {
      const siteId = siteByRootTask.get(row.root_task);
      return siteId === undefined ? [] : [{ taskId: row.id, siteId, parentTaskId: row.parent_task }];
    });
  }
}
