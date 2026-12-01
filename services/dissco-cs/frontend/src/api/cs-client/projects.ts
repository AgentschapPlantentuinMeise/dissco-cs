import { csFetch, csFetchField } from './request';
import { urlPath, withSite } from '../url';
import {
  FormLayoutDto,
  InstitutionDto,
  ManualDetailDto,
  MadocCreateResourceClaimDto,
  MadocPrepareClaimDto,
  MadocProjectDto,
  MadocProjectListPageDto,
  MadocRandomManifestDto,
  ProjectDebugDto,
  ProjectProgressDto,
  ProjectProgressWithManifestsDto,
  SitePageLang,
} from '@dissco-cs/shared-types';

type ProjectListQuery = { published?: boolean };
// Madoc's structure answer, passed through; we only read the id of the project's own collection.
type MadocProjectStructure = { collectionId: number };


export const projectsApi = {
  // ---- projects (Madoc, asked as the caller) ----

  /**
   * One page of the site's projects from Madoc's public site API.
   * @param query page (from 1, default 1); published: true for only active and completed projects
   *   (status 1 or 2) -- without it Madoc gives a site admin every project, whatever its status
   * Who: anyone; Madoc decides what an anonymous visitor may see.
   * Returns: MadocProjectListPageDto (projects + pagination); Madoc's status passed through.
   */
  list: (query: ProjectListQuery & { page?: number } = {}) =>
    csFetch<MadocProjectListPageDto>(withSite('/projects', { page: query.page ?? 1, published: query.published })),

  /**
   * Same as list, but every page at once (the backend walks Madoc's pages).
   * @param query published, as in list
   * Who: anyone.
   * Returns: MadocProjectDto[].
   */
  listAll: (query: ProjectListQuery = {}) =>
    csFetchField<MadocProjectDto[]>(withSite('/projects', { all: true, published: query.published }), 'projects'),

  /**
   * One project from Madoc's public site API.
   * @param projectId Madoc project id or slug
   * Who: anyone; a project that is not published only for site admins (Madoc decides).
   * Returns: MadocProjectDto; 404 when the project is unknown or the caller may not see it.
   */
  get: (projectId: string | number) => csFetch<MadocProjectDto>(withSite(urlPath`/projects/${projectId}`)),

  /**
   * Creates a project through Madoc's own project creation (collection, capture model and root
   * task), the same route as Madoc's "New project" and "Duplicate" buttons.
   * @param body label and summary per language ({ en: ['…'] }); slug, unique on the site; to copy
   *   another project's form: template 'remote' with remote_template from exportTemplate. Passed on
   *   to Madoc unchecked.
   * Who: site admin (checked again by Madoc on the caller's own token).
   * Returns: the new MadocProjectDto; Madoc's status passed through unchanged.
   */
  create: (body: {
    label: Record<string, string[]>;
    summary: Record<string, string[]>;
    slug: string;
    template?: 'remote';
    remote_template?: unknown;
    duplicate_project_id?: number;
  }) => csFetch<MadocProjectDto>('/projects', { method: 'POST', body: JSON.stringify(body) }),

  /**
   * A project's capture model and settings as a template, to pass as remote_template to create.
   * @param projectId Madoc project id or slug
   * Who: site admin.
   * Returns: Madoc's template, not modeled.
   */
  exportTemplate: (projectId: string | number) => csFetch<unknown>(urlPath`/projects/${projectId}/export`),

  /**
   * The project's own collection, where its manifests are linked (see iiifApi.setCollectionStructure).
   * @param projectId Madoc project id or slug
   * Who: site admin.
   * Returns: { collectionId }.
   */
  getStructure: (projectId: string | number) => csFetch<MadocProjectStructure>(urlPath`/projects/${projectId}/structure`),

  /**
   * Changes a project's status, like Madoc's pause / resume / complete / archive buttons.
   * @param projectId Madoc project id or slug
   * @param status 0 paused, 1 active, 2 published/complete, 3 archived, 4 prepared
   * Who: site admin.
   * Returns: nothing; Madoc's status passed through unchanged.
   */
  setStatus: (projectId: string | number, status: number) =>
    csFetch<void>(urlPath`/projects/${projectId}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),

  // ---- picking and claiming work (Madoc, as the volunteer) ----

  /**
   * A random manifest of the project that still needs work, without claiming it yet.
   * @param projectId Madoc project id or slug
   * @param body optional collectionId to pick from one collection only
   * Who: logged-in user with access to the project.
   * Returns: MadocRandomManifestDto (manifest id, remaining tasks); Madoc's status passed through.
   */
  randomManifest: (projectId: string | number, body: { collectionId?: number } = {}) =>
    csFetch<MadocRandomManifestDto>(urlPath`/projects/${projectId}/random`, {
      method: 'POST',
      body: JSON.stringify({ ...body, type: 'manifest', claim: false }),
    }),

  /**
   * Makes sure the capture model for this manifest exists (Madoc copies the project's base model
   * the first time) and says whether the caller already has a claim on it. Call before claim: a
   * plain model lookup does not find a model that was never derived.
   * @param projectId Madoc project id
   * @param claim { manifestId }, passed on to Madoc unchecked
   * Who: logged-in user with access to the project.
   * Returns: MadocPrepareClaimDto (model id, existing claim); 404 when the caller has no access to
   *   the project (Madoc answers 404, not 403); Madoc's status passed through unchanged.
   */
  prepareClaim: (projectId: string | number, claim: Record<string, unknown>) =>
    csFetch<MadocPrepareClaimDto>(urlPath`/projects/${projectId}/prepare-claim`, { method: 'POST', body: JSON.stringify(claim) }),

  /**
   * Claims a manifest for the caller: creates their task on it.
   * @param projectId Madoc project id
   * @param claim { manifestId, status: 0, revisionId } -- revisionId is stored on the task so a
   *   later visit reuses the same draft. Passed on to Madoc unchecked.
   * Who: logged-in user with access to the project.
   * Returns: MadocCreateResourceClaimDto (the claim with its task id); Madoc's status passed
   *   through, e.g. when the manifest reached its maximum of contributors.
   */
  claim: (projectId: string | number, claim: Record<string, unknown>) =>
    csFetch<MadocCreateResourceClaimDto>(urlPath`/projects/${projectId}/claim`, { method: 'POST', body: JSON.stringify(claim) }),

  /**
   * Deletes the caller's own claim task entirely, instead of setting it to abandoned (-1).
   * Follow with resyncClaim, or the manifest may stay blocked.
   * @param projectId Madoc project id
   * @param claim { manifestId }, passed on to Madoc unchecked
   * Who: the user who holds the claim.
   * Returns: nothing; Madoc's status passed through unchanged.
   */
  revokeClaim: (projectId: string | number, claim: Record<string, unknown>) =>
    csFetch<void>(urlPath`/projects/${projectId}/revoke-claim`, { method: 'POST', body: JSON.stringify(claim) }),

  /**
   * Recounts a manifest's contributors after a claim was released, and reopens it when there is
   * room again -- Madoc only recounts on a new claim, never on a release.
   * @param projectId Madoc project id
   * @param manifestId Madoc manifest id
   * Who: logged-in user.
   * Returns: true when it was reopened; false when nothing had to change.
   */
  resyncClaim: (projectId: string | number, manifestId: string | number) =>
    csFetchField<boolean>(withSite(urlPath`/projects/${projectId}/manifests/${manifestId}/resync-claim`), 'resynced', {
      method: 'POST',
    }),

  // ---- progress and debug ----

  /**
   * How far a project is, the same for every visitor: the percentage of manifests in review or
   * accepted, the number of manifests and volunteers, and whether every manifest is taken. For a
   * project card; the project page uses getProgressWithManifests.
   * @param projectId Madoc project id or slug
   * @param signal optional, to cancel the request
   * Who: anyone; a project that is not published only for site admins.
   * Returns: ProjectProgressDto; 404 when the project is unknown or the caller may not see it.
   */
  getProgress: (projectId: string | number, signal?: AbortSignal) =>
    csFetch<ProjectProgressDto>(withSite(urlPath`/projects/${projectId}/progress`), { signal }),

  /**
   * getProgress plus the manifests that can still be picked (not done, contributor maximum not
   * reached), with their thumbnails. Heavier: the server reads every page of the collection for the
   * thumbnails.
   * @param projectId Madoc project id or slug
   * @param signal optional, to cancel the request
   * Who: anyone; a project that is not published only for site admins.
   * Returns: ProjectProgressWithManifestsDto; 404 when the project is unknown or the caller may not see it.
   */
  getProgressWithManifests: (projectId: string | number, signal?: AbortSignal) =>
    csFetch<ProjectProgressWithManifestsDto>(withSite(urlPath`/projects/${projectId}/progress`, { manifests: true }), { signal }),

  /**
   * Per manifest of a project, its tasks and whether it counts as transcribed (a task with status
   * 2 or 3, the same rule as getProgress) -- to check the progress percentage by hand.
   * @param projectId Madoc project id or slug
   * Who: site admin.
   * Returns: ProjectDebugDto.
   */
  getTaskDebug: (projectId: string | number) => csFetch<ProjectDebugDto>(urlPath`/projects/${projectId}/task-debug`),

  // ---- the project's form layout ----

  /**
   * The form layout of a project: the layout of the project's form name.
   * @param projectSlug the project's slug (MadocProjectDto.slug)
   * Who: logged-in user.
   * Returns: FormLayoutDto; null when the project's form name has no layout, or when the project is
   *   not known yet (a new project or a renamed model shows up within about a minute).
   */
  getFormLayout: (projectSlug: string) => csFetch<FormLayoutDto | null>(urlPath`/projects/${projectSlug}/form-layout`),

  // ---- the project's manual ----

  /**
   * The manual of a project, through the project's form name: title, text and
   * attachments per language.
   * @param projectSlug the project's slug
   * Who: anyone.
   * Returns: ManualDetailDto; null when the project has no manual, or is not published and the caller
   *   is not a site admin.
   */
  getManual: (projectSlug: string) =>
    csFetch<ManualDetailDto | null>(withSite(urlPath`/projects/${projectSlug}/manual`)),

  /**
   * Builds the download URL of the manual's attachment in one language -- no request is made.
   * @param projectSlug the project's slug
   * @param lang the language (SITE_PAGE_LANGS)
   * Returns: the URL; fetching it gives the file, or 404 when there is none.
   */
  manualAttachmentUrl: (projectSlug: string, lang: SitePageLang) =>
    withSite(urlPath`/api/dissco-cs/projects/${projectSlug}/manual/attachment/${lang}`),

  // ---- the project's institution ----

  /**
   * The active institution of a project, through the project's form name.
   * @param projectSlug the project's slug
   * Who: anyone.
   * Returns: InstitutionDto; null when there is none, it is inactive, or the project is not published
   *   and the caller is not a site admin.
   */
  getInstitution: (projectSlug: string) =>
    csFetch<InstitutionDto | null>(withSite(urlPath`/projects/${projectSlug}/institution`)),

  /**
   * Which institution every project belongs to, through the project's form name (the
   * institution set for that form in formsApi).
   * Input: none.
   * Who: logged-in user.
   * Returns: project slug -> institution id.
   */
  listInstitutionLinks: () => csFetchField<Record<string, number>>('/projects/institution-links', 'links'),
};
