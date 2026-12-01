import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { projectQueries } from '../../../api/queries/projects';
import { Select } from '../../../components/ui/Select';
import { useAutoSelectFirstSlug } from './use-auto-select-first-slug';
import { localeText, projectLabel } from '../../../utility/locale-text';
import { MadocProjectDto } from '@dissco-cs/shared-types';
import { rowHoverClass } from '../../../components/ui/list-styles';
import { Table, Td, Th } from '../../../components/ui/Table';
import { inputClass } from '../../../components/ui/input-styles';
import { FormField } from '../../../components/ui/FormField';
import { loadState } from '../../../api/query-state';
import { LoadingText } from '../../../components/layout/LoadingText';
import { SectionLoadError } from '../../../components/layout/SectionLoadError';
import { formatDay } from '../../../utility/format-date';

function taskDebugStatusLabel(status: number): string {
  switch (status) {
    case -1: return 'Rejected';
    case 0: return 'Not started';
    case 1: return 'In progress';
    case 2: return 'In review';
    case 3: return 'Done';
    case 4: return 'Changes requested';
    default: return `Unknown (${status})`;
  }
}

// Debug-only tab, deliberately not translated (no t()), so it can later be removed in one go.
// Shows, per manifest of a chosen project, its volunteer tasks and whether they count for the
// transcribed percentage (status 2 or 3), so that percentage on the project page can be checked.
export function TaskDebugSubview({ projects }: { projects: MadocProjectDto[] }) {
  const { i18n } = useTranslation('dissco-cs');
  const [selectedSlug, setSelectedSlug] = useState<string>('');

  useAutoSelectFirstSlug(projects, selectedSlug, setSelectedSlug);

  const selectedProject = projects.find(p => p.slug === selectedSlug) ?? null;

  const debugQuery = useQuery(projectQueries.taskDebug(selectedProject?.id));
  const { data } = debugQuery;
  const load = loadState(debugQuery);

  return (
    <div>
      <p className="text-sm text-gray-600 mb-4">
        Debug view: shows every manifest of the selected project, its crowdsourcing task(s) and status, and whether it
        counts towards the "transcribed" percentage shown on the project page (only "In review" or "Done" count).
      </p>

      <FormField label="Project" className="mb-5 max-w-sm">
        <Select
          value={selectedSlug}
          onChange={e => setSelectedSlug(e.target.value)}
          className={`${inputClass} w-full`}
        >
          {projects.map(project => (
            <option key={project.slug} value={project.slug}>
              {projectLabel(project, i18n.language)}
            </option>
          ))}
        </Select>
      </FormField>

      {load === 'loading' && <LoadingText />}
      {load === 'failed' && <SectionLoadError />}

      {data && (
        <>
          <div className="flex gap-6 mb-5 text-sm">
            <div><span className="font-semibold">Total manifests:</span> {data.totalManifests}</div>
            <div><span className="font-semibold">Computed percentage:</span> {data.transcribedPercentage}%</div>
          </div>

          <Table head={<>
                  <Th>Manifest</Th>
                  <Th>Tasks</Th>
                  <Th>Counts towards %</Th>
                </>}>
                {data.manifests.map(manifest => (
                  <tr key={manifest.manifestId} className={`${rowHoverClass} ${manifest.countsAsTranscribed ? 'bg-success-50' : ''}`}>
                    <Td>
                      {localeText(manifest.label, i18n.language) || `#${manifest.manifestId}`}
                      <span className="text-xs text-gray-400 ml-1">#{manifest.manifestId}</span>
                    </Td>
                    <Td>
                      {manifest.tasks.length === 0 ? (
                        <span className="text-gray-400">No tasks</span>
                      ) : (
                        <ul className="list-none m-0 p-0 space-y-1">
                          {manifest.tasks.map(task => (
                            <li key={task.id}>
                              {taskDebugStatusLabel(task.status)}
                              {task.assignee ? ` — ${task.assignee}` : ''}
                              {' · '}
                              {formatDay(task.modifiedAt, i18n.language)}
                            </li>
                          ))}
                        </ul>
                      )}
                    </Td>
                    <Td>
                      {manifest.countsAsTranscribed ? (
                        <span className="text-success-700 font-semibold">Yes</span>
                      ) : (
                        <span className="text-gray-400">No</span>
                      )}
                    </Td>
                  </tr>
                ))}
              </Table>
        </>
      )}
    </div>
  );
}
