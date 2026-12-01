import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { projectQueries } from '../../api/queries/projects';
import { institutionQueries } from '../../api/queries/institutions';
import { InstitutionDto, MadocProjectDto } from '@dissco-cs/shared-types';
import { loadState } from '../../api/query-state';
import { useNavItems } from '../../hooks/use-nav-items';

const MIN_QUERY_LENGTH = 2;

function matchesInternationalString(value: unknown, needle: string): boolean {
  if (!value || typeof value !== 'object') {
    return false;
  }

  return Object.values(value as Record<string, unknown>).some(entry => {
    if (Array.isArray(entry)) {
      return entry.some(s => typeof s === 'string' && s.toLowerCase().includes(needle));
    }
    return typeof entry === 'string' && entry.toLowerCase().includes(needle);
  });
}

export function useSearch(query: string) {
  const projectsQuery = useQuery(projectQueries.listAll());
  // With the Institutions page switched off, the search finds projects only.
  const institutionsActive = useNavItems().isActive('institutions');
  const institutionsQuery = useQuery({ ...institutionQueries.active(), enabled: institutionsActive });

  const trimmed = query.trim().toLowerCase();
  const isActive = trimmed.length >= MIN_QUERY_LENGTH;

  const projects = useMemo(() => {
    if (!isActive) {
      return [];
    }
    return (projectsQuery.data || []).filter(
      (project: MadocProjectDto) =>
        project.status === 1 &&
        (matchesInternationalString(project.label, trimmed) || matchesInternationalString(project.summary, trimmed))
    );
  }, [projectsQuery.data, isActive, trimmed]);

  const institutions = useMemo(() => {
    if (!isActive || !institutionsActive) {
      return [];
    }
    return (institutionsQuery.data || []).filter(
      (institution: InstitutionDto) =>
        matchesInternationalString(institution.name, trimmed) ||
        matchesInternationalString(institution.description, trimmed)
    );
  }, [institutionsQuery.data, isActive, institutionsActive, trimmed]);

  return {
    isActive,
    projects,
    institutions,
    // A disabled query never gets data, so it is left out of the load state.
    load: institutionsActive ? loadState(projectsQuery, institutionsQuery) : loadState(projectsQuery),
  };
}
