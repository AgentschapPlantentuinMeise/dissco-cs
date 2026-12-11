import { MadocAnnotationDocumentDto, MadocBaseFieldDto, MadocBoxSelectorState } from '@dissco-cs/shared-types';
import { generateUUID } from './madoc-ids';

/** A path into the document tree: alternating property name and instance index, e.g. ['author', 0, 'name', 0]. */
export type DocumentPath = Array<string | number>;

function isField(entry: MadocBaseFieldDto | MadocAnnotationDocumentDto): entry is MadocBaseFieldDto {
  return (entry as MadocAnnotationDocumentDto).type !== 'entity';
}

// A contribution's own copy of a field: a new id, tagged with the revision, `revises` pointing at
// the field it replaces, no drawn region. The model's own (canonical) field keeps its value, which is
// the model author's default; a copy of another contribution's field starts empty.
function forkField(field: MadocBaseFieldDto, revisionId: string): MadocBaseFieldDto {
  const fork: MadocBaseFieldDto = JSON.parse(JSON.stringify(field));
  fork.id = generateUUID();
  fork.revision = revisionId;
  fork.revises = field.revision ? field.revises ?? null : field.id;
  if (field.revision) fork.value = undefined;
  if (fork.selector) {
    fork.selector = { ...fork.selector, id: generateUUID(), state: null, revisionId: null, revises: null };
  }
  return fork;
}

/**
 * The document of one contribution (revision), the way Madoc's own editor builds it (forkDocument in
 * madoc-ts), reduced to what our forms use: no model roots, no adding entries. The model's document
 * holds the model's own fields plus a copy per contribution; this keeps, per property, only the
 * copies of this revision. A property without one gets a new copy (see forkField) of the model's
 * own field, or of the first entry when an older contribution overwrote that field in place.
 * Every field of the result is tagged, so Madoc stores the whole contribution, also the fields
 * left empty, and never touches the model's own fields or other contributions. Entities keep their
 * id: Madoc then adds the copies inside the existing entity.
 * @param document the capture model's document (MadocCaptureModelDto.document); left untouched
 * @param revisionId the contribution's revision id (the claim's revision id, ReviewTaskDto.revisionId)
 * Returns: a new document with the same properties, each holding this revision's entries.
 */
export function revisionDocument(document: MadocAnnotationDocumentDto, revisionId: string): MadocAnnotationDocumentDto {
  const properties: MadocAnnotationDocumentDto['properties'] = {};
  for (const [term, list] of Object.entries(document.properties)) {
    const entries: Array<MadocBaseFieldDto | MadocAnnotationDocumentDto> = list;
    const entities = entries.filter((entry): entry is MadocAnnotationDocumentDto => !isField(entry));
    if (entities.length > 0) {
      properties[term] = entities.map(entity => revisionDocument(entity, revisionId));
      continue;
    }
    const fields = entries.filter(isField);
    const own = fields.filter(field => field.revision === revisionId);
    const template = fields.find(field => !field.revision) ?? fields[0];
    properties[term] = own.length > 0 ? JSON.parse(JSON.stringify(own)) : template ? [forkField(template, revisionId)] : [];
  }
  return { ...document, properties };
}

/** Shared by setFieldValue/setFieldSelector: walks to the field at `path` and replaces it with `updateField`'s result. */
function updateFieldAtPath(
  document: MadocAnnotationDocumentDto,
  path: DocumentPath,
  updateField: (field: MadocBaseFieldDto) => MadocBaseFieldDto
): MadocAnnotationDocumentDto {
  if (path.length < 2) {
    throw new Error(`Invalid document path: ${JSON.stringify(path)}`);
  }

  const [term, indexRaw, ...rest] = path;
  const index = Number(indexRaw);
  const list = document.properties[term] ?? [];
  const entry = list[index];

  if (!entry) {
    throw new Error(`No entry at ${term}[${index}]`);
  }

  let updatedEntry: MadocBaseFieldDto | MadocAnnotationDocumentDto;
  if (rest.length === 0) {
    if (!isField(entry)) throw new Error(`Path ${JSON.stringify(path)} resolves to an entity, not a field`);
    updatedEntry = updateField(entry);
  } else {
    if (isField(entry)) throw new Error(`Path ${JSON.stringify(path)} expects a nested entity`);
    updatedEntry = updateFieldAtPath(entry, rest, updateField);
  }

  const updatedList = list.slice();
  updatedList[index] = updatedEntry as any;

  return {
    ...document,
    properties: {
      ...document.properties,
      [term]: updatedList,
    },
  };
}

/**
 * Returns a new document with the value at `path` replaced — the rest of the tree is left untouched.
 * `revisionId` must be the same id used as `revision.id` when submitting, so the server's
 * merge logic (extract-valid-revision-changes.ts) recognises this field as part of that revision.
 */
export function setFieldValue(document: MadocAnnotationDocumentDto, path: DocumentPath, value: unknown, revisionId: string): MadocAnnotationDocumentDto {
  return updateFieldAtPath(document, path, field => ({ ...field, value, revision: revisionId }));
}

/** Returns a new document with the region drawn on the image stored on the field's selector at `path`. */
export function setFieldSelector(document: MadocAnnotationDocumentDto, path: DocumentPath, state: MadocBoxSelectorState, revisionId: string): MadocAnnotationDocumentDto {
  return updateFieldAtPath(document, path, field => {
    if (!field.selector) throw new Error(`Field at ${JSON.stringify(path)} has no selector configured`);
    return { ...field, selector: { ...field.selector, state }, revision: revisionId };
  });
}

/** Reads the current value at `path`, or undefined if it doesn't resolve to a field. */
export function getFieldValue(document: MadocAnnotationDocumentDto, path: DocumentPath): unknown {
  const [term, indexRaw, ...rest] = path;
  const index = Number(indexRaw);
  const entry = document.properties[term]?.[index];
  if (!entry) return undefined;
  if (rest.length === 0) return isField(entry) ? entry.value : undefined;
  return isField(entry) ? undefined : getFieldValue(entry, rest);
}

export interface SelectorEntry {
  path: DocumentPath;
  id: string;
  state: MadocBoxSelectorState;
}

/** Walks the whole document tree (regardless of dependent/visibility rules) collecting every field that has a region drawn — used to render saved regions as overlays on the image. */
export function collectSelectorStates(document: MadocAnnotationDocumentDto, pathPrefix: DocumentPath = []): SelectorEntry[] {
  const results: SelectorEntry[] = [];
  for (const [term, list] of Object.entries(document.properties)) {
    list.forEach((entry, index) => {
      const path = [...pathPrefix, term, index];
      if (isField(entry)) {
        if (entry.selector?.state) {
          results.push({ path, id: entry.id, state: entry.selector.state as MadocBoxSelectorState });
        }
      } else {
        results.push(...collectSelectorStates(entry, path));
      }
    });
  }
  return results;
}

/**
 * The key that links a field's question mark to its help: the terms of its document path without
 * the list positions, so every copy of a repeated field or group points to the same help.
 * @param path the field's document path, e.g. ['identification', 0, 'name', 0]
 * Returns: e.g. 'identification.name'.
 */
export function fieldHelpKey(path: DocumentPath): string {
  return path.filter(part => typeof part === 'string').join('.');
}

/** Path equality by value, since paths are recreated on every render. */
export function pathsEqual(a: DocumentPath | null | undefined, b: DocumentPath | null | undefined): boolean {
  if (!a || !b) return a === b;
  return a.length === b.length && a.every((part, i) => part === b[i]);
}
