import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '../../../components/ui/Select';
import { projectLabel } from '../../../utility/locale-text';
import { institutionLabel, manualLabel } from '../../../utility/site-lang-text';
import { useTableRows } from '../../../hooks/use-table-rows';
import { Pagination } from '../../../components/ui/Pagination';
import { FormDto, MadocProjectDto, InstitutionDto, ManualSummaryDto } from '@dissco-cs/shared-types';
import { rowHoverClass } from '../../../components/ui/list-styles';
import { SortableTh, Table, Td } from '../../../components/ui/Table';
import { filterFieldClass } from '../../../components/ui/input-styles';
import { MadocProjectAdminLink } from '../../../components/projects/MadocProjectAdminLink';

type ProjectSort = 'project' | 'form' | 'institution' | 'manual';

// Read only: a project gets its institution and manual through its form name, which is
// set on the Forms page.
export function ProjectsSubview({ projects, manuals, institutions, forms }: {
  projects: MadocProjectDto[];
  manuals: ManualSummaryDto[];
  institutions: InstitutionDto[];
  forms: FormDto[];
}) {
  const { t, i18n } = useTranslation('dissco-cs');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterInstitutionId, setFilterInstitutionId] = useState<'all' | 'none' | string>('all');
  const [filterManualId, setFilterManualId] = useState<'all' | 'none' | string>('all');
  const formBySlug = new Map(forms.flatMap(form => form.projects.map(project => [project.slug, form] as const)));
  const institutionOf = (project: MadocProjectDto) => institutions.find(inst => inst.id === formBySlug.get(project.slug)?.institutionId);
  const manualOf = (project: MadocProjectDto) => manuals.find(m => m.id === formBySlug.get(project.slug)?.manualId);

  const filteredProjects = projects.filter(project => {
    const matchesSearch = projectLabel(project, i18n.language)
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());
    if (!matchesSearch) return false;

    const form = formBySlug.get(project.slug);
    const institutionId = form?.institutionId ?? null;
    if (filterInstitutionId === 'none' && institutionId !== null) return false;
    if (filterInstitutionId !== 'all' && filterInstitutionId !== 'none' && String(institutionId) !== filterInstitutionId) return false;

    const manualId = form?.manualId ?? null;
    if (filterManualId === 'none' && manualId !== null) return false;
    if (filterManualId !== 'all' && filterManualId !== 'none' && String(manualId) !== filterManualId) return false;

    return true;
  });

  const sortValue: Record<ProjectSort, (project: MadocProjectDto) => string | undefined> = {
    project: project => projectLabel(project, i18n.language),
    form: project => formBySlug.get(project.slug)?.formName,
    institution: project => {
      const institution = institutionOf(project);
      return institution && institutionLabel(institution, i18n.language, t('sm_institution_inactive'));
    },
    manual: project => {
      const manual = manualOf(project);
      return manual && manualLabel(manual, i18n.language);
    },
  };
  // A new search or filter starts again on page 1 in its own handler; a new sort does so itself.
  const { sort, toggleSort, pageRows, currentPage, totalPages, setCurrentPage } = useTableRows(filteredProjects, {
    initialSort: { key: 'project', dir: 'asc' },
    valueOf: sortValue,
  });

  return (
    <div>
      <p className="text-sm text-muted mb-4">{t('sm_project_links_intro')}</p>

      <Table head={<>
              <SortableTh column="project" sort={sort} onSort={toggleSort} label={t('sm_projects_table_project')} className="align-top">
                <input
                  value={searchQuery}
                  onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                  placeholder={t('sm_projects_search_placeholder')}
                  className={filterFieldClass}
                />
              </SortableTh>
              <SortableTh column="form" sort={sort} onSort={toggleSort} label={t('sm_form_layouts_table_form')} className="align-top w-[22%]" />
              <SortableTh column="institution" sort={sort} onSort={toggleSort} label={t('sm_project_institution_label')} className="align-top w-[22%]">
                <Select
                  value={filterInstitutionId}
                  onChange={e => { setFilterInstitutionId(e.target.value); setCurrentPage(1); }}
                  className={filterFieldClass}
                >
                  <option value="all">{t('sm_project_filter_institution_all')}</option>
                  <option value="none">{t('sm_project_filter_institution_none')}</option>
                  {institutions.map(inst => (
                    <option key={inst.id} value={inst.id}>
                      {institutionLabel(inst, i18n.language, t('sm_institution_inactive'))}
                    </option>
                  ))}
                </Select>
              </SortableTh>
              <SortableTh column="manual" sort={sort} onSort={toggleSort} label={t('sm_project_manual_label')} className="align-top w-[22%]">
                <Select
                  value={filterManualId}
                  onChange={e => { setFilterManualId(e.target.value); setCurrentPage(1); }}
                  className={filterFieldClass}
                >
                  <option value="all">{t('sm_project_filter_manual_all')}</option>
                  <option value="none">{t('sm_project_filter_manual_none')}</option>
                  {manuals.map(manual => (
                    <option key={manual.id} value={manual.id}>
                      {manualLabel(manual, i18n.language)}
                    </option>
                  ))}
                </Select>
              </SortableTh>
            </>}>
            {pageRows.map(project => {
              const form = formBySlug.get(project.slug);
              const linked = manualOf(project);
              const institution = institutionOf(project);
              return (
                <tr key={project.slug} className={rowHoverClass}>
                  <Td className="align-top">
                    <span className="font-medium">
                      <MadocProjectAdminLink project={project} />
                    </span>
                  </Td>
                  <Td className="align-top">
                    {form?.formName ?? t('sm_manuals_chip_none')}
                  </Td>
                  <Td className="align-top">
                    {institution ? (
                      <span className={institution.isActive ? '' : 'text-subtle'}>
                        {institutionLabel(institution, i18n.language, t('sm_institution_inactive'))}
                      </span>
                    ) : t('sm_manuals_chip_none')}
                  </Td>
                  <Td className="align-top">
                    {linked ? manualLabel(linked, i18n.language) : t('sm_manuals_chip_none')}
                  </Td>
                </tr>
              );
            })}
          </Table>
      <Pagination currentPage={currentPage} totalPages={totalPages} onChange={setCurrentPage} label={t('sm_projects_pagination_label')} />
    </div>
  );
}
