import { Context } from 'hono';

import { requestBearerToken } from '../auth/auth.js';
import { publicSitePath } from '../madoc-client/client.js';
import { fetchSiteProject } from '../madoc-client/projects.js';
import { needsMadocVisibilityCheck } from '../logic/projects.logic.js';
import { getProjectStatus } from './forms.service.js';

// Public routes about one project read Madoc with the service token or read our own tables, so
// Madoc's own rule (an unpublished project is for site admins only) does not apply there by itself.
// For a published project the cached status is enough. For any other project Madoc's public
// project route is asked with the visitor's own token: Madoc checks that token's signature, so a
// forged admin token does not get through, even on paths where the gateway does not check it.
export async function isProjectVisible(c: Context, siteId: number, projectIdOrSlug: string): Promise<boolean> {
  if (!needsMadocVisibilityCheck(await getProjectStatus(siteId, projectIdOrSlug))) {
    return true;
  }

  const path = publicSitePath(c, `/projects/${projectIdOrSlug}`);
  if (!path) {
    return false;
  }

  const response = await fetchSiteProject(path, requestBearerToken(c));
  // Only the status matters; the body is dropped so the connection is freed.
  await response.body?.cancel();
  return response.ok;
}
