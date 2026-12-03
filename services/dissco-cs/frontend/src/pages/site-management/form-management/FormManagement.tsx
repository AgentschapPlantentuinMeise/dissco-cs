import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { LuPencil } from 'react-icons/lu';
import { institutionQueries } from '../../../api/queries/institutions';
import { manualQueries } from '../../../api/queries/manuals';
import { PageHeader } from '../../../components/layout/PageHeader';
import { PageBody } from '../../../components/layout/PageBody';
import { ManageLoadError } from '../ManageLoadError';
import { IconButton } from '../../../components/ui/IconButton';
import { SavedNotice } from '../../../components/ui/SavedNotice';
import { rowHoverClass, rowNameClass, savedRowClass } from '../../../components/ui/list-styles';
import { SortableTh, Table, Td, Th } from '../../../components/ui/Table';
import { useTableRows } from '../../../hooks/use-table-rows';
import { Pagination } from '../../../components/ui/Pagination';
import { projectLabel } from '../../../utility/locale-text';
import { EmptyText } from '../../../components/layout/EmptyText';
import { LoadingText } from '../../../components/layout/LoadingText';
import { loadState } from '../../../api/query-state';
import { institutionLabel, manualLabel } from '../../../utility/site-lang-text';
import { MadocProjectAdminLink } from '../../../components/projects/MadocProjectAdminLink';
import { useFormEditor } from './use-form-editor';
import { FormProjectCounts } from './FormProjectCounts';
import { FormEditor } from './FormEditor';
import { FormDto } from '@dissco-cs/shared-types';

type FormSort = 'form' | 'projects' | 'template' | 'layout' | 'institution' | 'manual';

// Everything a project gets through its form name: one row per form, with its layout, institution
// and manual. An opened form replaces the list, because the layout editor needs the full width for
// the structure and the preview.
export function FormManagement() {
  const { t, i18n } = useTranslation('dissco-cs');
  const editor = useFormEditor();
  const institutionsQuery = useQuery(institutionQueries.admin());
  const manualsQuery = useQuery(manualQueries.list());
  const institutions = institutionsQuery.data ?? [];
  const manuals = manualsQuery.data ?? [];
  const forms = editor.formsQuery.data ?? [];
  const institutionOf = (form: FormDto) => institutions.find(inst => inst.id === form.institutionId);
  const manualOf = (form: FormDto) => manuals.find(m => m.id === form.manualId);
  const templateOf = (form: FormDto) => form.projects.find(project => project.id === form.templateProjectId);

  const sortValue: Record<FormSort, (form: FormDto) => string | number | undefined> = {
    form: form => form.formName,
    projects: form => form.projects.length,
    template: form => {
      const template = templateOf(form);
      return template && projectLabel(template, i18n.language);
    },
    layout: form => t(form.layout ? 'sm_forms_layout_own' : 'sm_forms_layout_default'),
    institution: form => {
      const institution = institutionOf(form);
      return institution && institutionLabel(institution, i18n.language, t('sm_institution_inactive'));
    },
    manual: form => {
      const manual = manualOf(form);
      return manual && manualLabel(manual, i18n.language);
    },
  };
  // A saved form can land on another page of the list, so the list goes to the page it is on.
  const paged = useTableRows(forms, {
    initialSort: { key: 'form', dir: 'asc' },
    valueOf: sortValue,
    follow: { id: editor.savedFormName, idOf: form => form.formName },
  });
  const { sort, toggleSort } = paged;

  const state = loadState(editor.formsQuery, institutionsQuery, manualsQuery);
  if (state === 'failed') return <ManageLoadError />;

  const page = (content: ReactNode) => (
    <PageBody>
      <PageHeader variant="plain" back={{ href: '/manage', label: t('sm_back_to_hub') }} title={t('sm_tile_forms_title')} />
      {content}
    </PageBody>
  );

  if (state === 'loading') return page(<LoadingText />);

  if (editor.editing) {
    return page(<FormEditor form={editor.editing} editor={editor} forms={forms} institutions={institutions} manuals={manuals} />);
  }

  const noneText = <span className="text-muted">{t('sm_manuals_chip_none')}</span>;

  return page(
    <div>
      <p className="text-sm text-muted mt-0 mb-4">{t('sm_form_layouts_intro')}</p>
      {forms.length === 0 ? (
        <EmptyText>{t('sm_form_layouts_empty')}</EmptyText>
      ) : (
        <Table
          head={
            <>
              <SortableTh column="form" sort={sort} onSort={toggleSort} label={t('sm_form_layouts_table_form')} />
              <SortableTh column="projects" sort={sort} onSort={toggleSort} label={t('sm_form_layouts_table_projects')} className="w-[17%]" />
              <SortableTh column="template" sort={sort} onSort={toggleSort} label={t('sm_forms_template_label')} className="w-[20%]" />
              <SortableTh column="layout" sort={sort} onSort={toggleSort} label={t('sm_form_layouts_table_layout')} className="w-[10%]" />
              <SortableTh column="institution" sort={sort} onSort={toggleSort} label={t('sm_project_institution_label')} className="w-[14%]" />
              <SortableTh column="manual" sort={sort} onSort={toggleSort} label={t('sm_project_manual_label')} className="w-[16%]" />
              <Th width="icon" />
            </>
          }
        >
              {paged.pageRows.map(form => {
                const institution = institutionOf(form);
                const manual = manualOf(form);
                const template = templateOf(form);
                const isSaved = editor.savedFormName === form.formName;
                return (
                  <tr key={form.formName} className={`${rowHoverClass} ${isSaved ? savedRowClass : ''}`}>
                    <Td className={rowNameClass}>{form.formName}</Td>
                    <Td>
                      <FormProjectCounts projects={form.projects} />
                    </Td>
                    <Td>
                      {/* Madoc's project page has "Duplicate this project", which picks the right
                          create route itself (tabular projects use another one). */}
                      {template ? <MadocProjectAdminLink project={template} title={t('sm_forms_template_open')} /> : noneText}
                    </Td>
                    <Td>
                      {form.layout ? t('sm_forms_layout_own') : <span className="text-muted">{t('sm_forms_layout_default')}</span>}
                    </Td>
                    <Td>
                      {institution ? (
                        <span className={institution.isActive ? '' : 'text-subtle'}>
                          {institutionLabel(institution, i18n.language, t('sm_institution_inactive'))}
                        </span>
                      ) : noneText}
                    </Td>
                    <Td>
                      {manual ? manualLabel(manual, i18n.language) : noneText}
                    </Td>
                    <Td className="text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-4">
                        {isSaved && <SavedNotice />}
                        <IconButton icon={LuPencil} label={t('common_edit')} onClick={() => editor.open(form)} />
                      </div>
                    </Td>
                  </tr>
                );
              })}
        </Table>
      )}
      <Pagination currentPage={paged.currentPage} totalPages={paged.totalPages} onChange={paged.setCurrentPage} label={t('sm_forms_pagination_label')} />
    </div>
  );
}
