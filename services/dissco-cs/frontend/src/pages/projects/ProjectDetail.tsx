import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { taskQueries } from '../../api/queries/tasks';
import { projectQueries } from '../../api/queries/projects';
import { useTranslation } from 'react-i18next';
import { useCurrentProject } from '../../hooks/use-current-project';
import { useProjectProgressWithManifests } from '../../hooks/use-project-progress';
import { useCurrentUser } from '../../hooks/use-current-user';
import { useBackHref } from '../../hooks/use-return-link';
import { projectsApi } from '../../api/cs-client/projects';
import { buildMyTaskLink, latestTaskPerObject, msUntilRelease, taskDisplayName } from '../../utility/tasks';
import { HrefLink } from '../../utility/href-link';
import { LocaleString } from '../../components/ui/LocaleString';
import { Button } from '../../components/ui/Button';
import { HeaderImage, PageHeader } from '../../components/layout/PageHeader';
import { ProjectAboutAside } from './ProjectAboutAside';
import { PageSection, PageSectionTone } from '../../components/layout/PageSection';
import { PageLoadError } from '../../components/layout/PageLoadError';
import { SectionLoadError } from '../../components/layout/SectionLoadError';
import { AboutColumns } from '../../components/layout/AboutColumns';
import { localeText } from '../../utility/localized-text';
import { projectImageUrl } from '../../utility/project-image-url';
import { currentLocation, withQuery } from '../../api/url';
import { ManualModal } from '../../components/manuals/ManualModal';
import { rowHoverClass, rowNameLinkClass } from '../../components/ui/list-styles';
import { ProjectForumTopics } from './ProjectForumTopics';
import { usePagedGrid } from '../../hooks/use-paged-grid';
import { useProjectManual } from '../../hooks/use-project-manual';
import { useNavItems } from '../../hooks/use-nav-items';
import { Pagination } from '../../components/ui/Pagination';
import { failedToLoad } from '../../api/query-state';
import { LoadingText } from '../../components/layout/LoadingText';
import { formatTimeUntil } from '../../utility/format';

function manualSeenKey(projectSlug: string): string {
  return `project-manual-seen-${projectSlug}`;
}

function otherTone(tone: PageSectionTone): PageSectionTone {
  return tone === 'page' ? 'white' : 'page';
}

export function ProjectDetail() {
  const { t, i18n } = useTranslation('dissco-cs');
  const projectQuery = useCurrentProject();
  const project = projectQuery.data;
  const user = useCurrentUser();
  const navigate = useNavigate();
  const [manualOpen, setManualOpen] = useState(false);
  const backToProjects = useBackHref('/explore');

  // The manual opens by itself once per project per browser. It only counts as seen once it was
  // really shown (markManualSeen runs from ManualModal's onShown), so a project that has no manual
  // yet keeps trying on the next visit instead of being marked "seen" silently.
  useEffect(() => {
    if (!project) return;
    if (localStorage.getItem(manualSeenKey(project.slug)) !== '1') {
      setManualOpen(true);
    }
  }, [project?.slug]);

  const markManualSeen = () => {
    if (project) {
      localStorage.setItem(manualSeenKey(project.slug), '1');
    }
  };


  // The "choose where to start" grid leaves out manifests that are done or have their maximum of
  // volunteers (see projectsApi.getProgress) -- with a maximum of 1 that includes the user's own
  // saved task. This separate query shows those saved tasks instead of letting them disappear.
  const ownTasksQuery = useQuery({ ...taskQueries.mine(user?.id), enabled: !!project && !!user });
  const ownTasksFailed = failedToLoad(ownTasksQuery);
  const ownSavedTasks = latestTaskPerObject(ownTasksQuery.data ?? []).filter(
    task => task.status === 1 && task.project?.slug === project?.slug
  );

  const progressQuery = useProjectProgressWithManifests(project?.id);
  const progress = progressQuery.data;
  const progressError = failedToLoad(progressQuery);
  const manifests = progress?.availableManifests ?? [];
  // The tiles are smaller than project cards, so a page holds more rows.
  const manifestGrid = usePagedGrid(manifests, 3);

  const { isActive } = useNavItems();
  const { data: institution } = useQuery({
    ...projectQueries.institution(project?.slug),
    enabled: !!project?.slug && isActive('institutions'),
  });
  const { data: manual } = useProjectManual(project?.slug);

  const navigateToFirstCanvas = async (manifestId: number) => {
    navigate(`/explore/${project!.slug}/manifests/${manifestId}/annotate`);
  };

  const { mutate: startRandom, isPending: isStarting } = useMutation({
    mutationFn: async () => {
      if (!project) return;
      if (!user) {
        // Same clean login redirect as AuthGate (no expired=1) - this is a plain "you need to
        // log in to start", not a session that actually expired.
        navigate(withQuery('/login', { redirect: currentLocation() }));
        return;
      }
      try {
        const result = await projectsApi.randomManifest(project.slug);
        if (result?.manifest) {
          await navigateToFirstCanvas(result.manifest);
        }
      } catch {
        navigate(`/explore/${project.slug}/manifests`);
      }
    },
  });

  if (failedToLoad(projectQuery)) {
    return (
      <PageLoadError error={projectQuery.error} notFoundText={t('project_not_found')} back={{ href: backToProjects, label: t('projects_all') }} />
    );
  }

  if (!project) {
    return (
      <PageSection>
        <LoadingText />
      </PageSection>
    );
  }

  const transcribedPercentage = progress?.transcribedPercentage || 0;
  const totalTasks = progress?.totalTasks || 0;

  const imageUrl = projectImageUrl(project);
  const allTasksTaken = progress?.allTasksTaken ?? false;
  const showManifests = progressError || allTasksTaken || manifests.length > 0;
  const showSavedTasks = ownTasksFailed || ownSavedTasks.length > 0;
  // The sections alternate page and white, starting below the header; the optional ones shift the rest.
  const aboutTone: PageSectionTone = showSavedTasks ? 'white' : 'page';
  const manifestsTone = otherTone(aboutTone);

  return (
    <>
      <PageHeader
        variant="split-banner"
        back={{ href: backToProjects, label: t('projects_all') }}
        title={<LocaleString>{project.label}</LocaleString>}
        actions={
          <Button variant="on-dark" onClick={() => startRandom()} loading={isStarting} disabled={allTasksTaken}>
            {isStarting ? t('pdp_starting') : t('pdp_btn_start')}
          </Button>
        }
        stats={[
          { value: progress ? `${transcribedPercentage}%` : '—', label: t('pdp_completed') },
          { value: progress ? totalTasks : '—', label: t('pdp_tasks') },
          { value: progress ? progress.volunteers : '—', label: t('institution_stats_volunteers') },
        ]}
        aside={imageUrl ? <HeaderImage src={imageUrl} /> : undefined}
      >
        <div
          className="h-1.5 max-w-[360px] bg-white/25 rounded-[3px] overflow-hidden"
          role="progressbar"
          aria-label={t('pdp_completed')}
          aria-valuenow={transcribedPercentage}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full bg-white transition-[width] duration-[0.6s] ease-in-out" style={{ width: `${transcribedPercentage}%` }} />
        </div>
      </PageHeader>
      {showSavedTasks && (
        <PageSection title={t('pdp_saved_tasks_title')}>
          {ownTasksFailed ? (
            <SectionLoadError />
          ) : (
            <div className="border-t border-line-subtle">
              {ownSavedTasks.map(task => (
                <HrefLink
                  key={task.id}
                  href={buildMyTaskLink(task)}
                  className={`flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 px-4 py-3 text-[0.9rem] ${rowNameLinkClass} border-b border-line-subtle last:border-b-0 ${rowHoverClass}`}
                >
                  {taskDisplayName(task, user!.name)}
                  {task.modifiedAt && (
                    <span className="text-[0.78rem] text-muted font-normal">
                      {t('my_tasks_releases_in', { time: formatTimeUntil(msUntilRelease(task.modifiedAt, new Date()), i18n.language) })}
                    </span>
                  )}
                </HrefLink>
              ))}
            </div>
          )}
        </PageSection>
      )}

      <PageSection tone={aboutTone} title={t('pdp_about_title')}>
        <AboutColumns
          text={localeText(project.summary, i18n.language)}
          aside={
            institution || manual ? (
              <ProjectAboutAside institution={institution} onOpenManual={manual ? () => setManualOpen(true) : undefined} />
            ) : undefined
          }
        />
      </PageSection>

      {showManifests && (
        <PageSection tone={manifestsTone} title={t('pdp_manifests_title')}>
          {progressError && <SectionLoadError />}
          {allTasksTaken && (
            <p className="m-0 px-5 py-4 bg-attention-50 border border-attention-200 rounded-lg text-attention-800 text-[0.95rem]">
              {t('pdp_all_tasks_taken')}
            </p>
          )}
          {manifests.length > 0 && (
            <div
              ref={manifestGrid.gridRef}
              className="grid [grid-template-columns:repeat(auto-fill,minmax(150px,1fr))] gap-[14px] max-[700px]:[grid-template-columns:repeat(auto-fill,minmax(120px,1fr))]"
            >
              {manifestGrid.pageItems.map(manifest => (
                <button
                  key={manifest.id}
                  onClick={() => navigateToFirstCanvas(manifest.id)}
                  className="flex flex-col bg-surface rounded overflow-hidden no-underline text-inherit transition-transform duration-200 border-none p-0 cursor-pointer text-left w-full hover:-translate-y-[3px]"
                >
                  <div
                    className="h-[100px] bg-surface-muted bg-cover bg-center bg-no-repeat"
                    style={manifest.thumbnail ? { backgroundImage: `url(${manifest.thumbnail})` } : undefined}
                  />
                  <LocaleString className="py-[7px] px-[9px] text-[0.78rem] leading-[1.35] m-0 line-clamp-2">
                    {manifest.label || t('pdp_manifest_untitled')}
                  </LocaleString>
                </button>
              ))}
            </div>
          )}
          <Pagination
            currentPage={manifestGrid.currentPage}
            totalPages={manifestGrid.totalPages}
            onChange={manifestGrid.setCurrentPage}
            label={t('pdp_manifests_pagination_label')}
          />
        </PageSection>
      )}

      {user && (
        <ProjectForumTopics
          projectSlug={project.slug}
          tone={otherTone(showManifests ? manifestsTone : aboutTone)}
        />
      )}

      <ManualModal
        projectSlug={project.slug}
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        onShown={markManualSeen}
      />
    </>
  );
}
