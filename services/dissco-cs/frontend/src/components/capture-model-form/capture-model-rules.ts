import {
  FormLayoutItem,
  MadocAnnotationDocumentDto,
  MadocBaseFieldDto,
  MadocModelFields,
  MadocNestedModelFields,
  MadocStructureNodeDto,
  MultilingualText,
  dependsOn,
  isRequired,
} from '@dissco-cs/shared-types';

// Rules of a capture model: which fields are visible, required and filled in. They decide whether
// the "required field" legend shows and whether the task may be submitted.

export function isEntityList(entry: Array<MadocBaseFieldDto> | Array<MadocAnnotationDocumentDto>): entry is Array<MadocAnnotationDocumentDto> {
  return entry.length > 0 && (entry[0] as MadocAnnotationDocumentDto).type === 'entity';
}

export function isEntityEmpty(entity: MadocAnnotationDocumentDto): boolean {
  return Object.values(entity.properties).every(list =>
    list.every(entry =>
      (entry as MadocAnnotationDocumentDto).type === 'entity' ? isEntityEmpty(entry as MadocAnnotationDocumentDto) : !(entry as MadocBaseFieldDto).value
    )
  );
}

// Mirrors madoc-ts's useResolvedDependant: a field/entity that depends on `<term>` (see dependsOn)
// only shows once the sibling property named `<term>` (at the same document level) has a value.
export function isDependentSatisfied(dependent: string | undefined, document: MadocAnnotationDocumentDto): boolean {
  if (!dependent) return true;

  const dependentEntry = document.properties[dependent]?.[0];
  if (!dependentEntry) return true;

  if ((dependentEntry as MadocAnnotationDocumentDto).type === 'entity') {
    return !isEntityEmpty(dependentEntry as MadocAnnotationDocumentDto);
  }
  const field = dependentEntry as MadocBaseFieldDto;
  return !(!field.value || field.value === '') || !!field.selector?.state;
}

export function isFieldEmpty(field: MadocBaseFieldDto): boolean {
  if (field.selector?.state) return false;
  const { value } = field;
  if (!value || value === '') return true;
  // checkbox-list-field's value is {[option]: boolean} rather than a primitive — it's only
  // "filled" once at least one option is actually checked, not just because the object exists.
  if (typeof value === 'object' && !Array.isArray(value)) {
    return !Object.values(value).some(Boolean);
  }
  return false;
}

// Walks the same fields as the form (skipping fields hidden by a dependent-on condition) to find
// whether any visible field or entity is required -- only then is the "required field" legend shown.
export function hasVisibleRequiredField(fields: MadocModelFields, document: MadocAnnotationDocumentDto): boolean {
  return fields.some(entry => {
    const isNested = Array.isArray(entry);
    const term = isNested ? (entry as MadocNestedModelFields)[0] : (entry as string);
    const list = document.properties[term] ?? [];

    if (isNested) {
      const [, nestedFields] = entry as MadocNestedModelFields;
      const entities = isEntityList(list) ? list : [];
      if (!isDependentSatisfied(dependsOn(entities[0]), document)) return false;
      return isRequired(entities[0]?.required) || entities.some(entity => hasVisibleRequiredField(nestedFields, entity));
    }

    const fieldList = !isEntityList(list) ? list : [];
    return fieldList.some(field => isDependentSatisfied(dependsOn(field), document) && isRequired(field.required));
  });
}

// Same walk, but collects the labels of required fields and entities that are still empty -- the
// task cannot be submitted until they are filled in.
export function collectMissingRequiredLabels(fields: MadocModelFields, document: MadocAnnotationDocumentDto): string[] {
  const labels: string[] = [];
  for (const entry of fields) {
    const isNested = Array.isArray(entry);
    const term = isNested ? (entry as MadocNestedModelFields)[0] : (entry as string);
    const list = document.properties[term] ?? [];

    if (isNested) {
      const [, nestedFields] = entry as MadocNestedModelFields;
      const entities = isEntityList(list) ? list : [];
      if (!isDependentSatisfied(dependsOn(entities[0]), document)) continue;
      if (isRequired(entities[0]?.required) && entities.every(isEntityEmpty)) {
        labels.push(entities[0]?.label ?? term);
      }
      entities.forEach(entity => labels.push(...collectMissingRequiredLabels(nestedFields, entity)));
      continue;
    }

    const fieldList = !isEntityList(list) ? list : [];
    fieldList.forEach(field => {
      if (isDependentSatisfied(dependsOn(field), document) && isRequired(field.required) && isFieldEmpty(field)) {
        labels.push(field.label);
      }
    });
  }
  return labels;
}

// One line of the form: a single entry (a field, or a group of fields), or 2 to 3 fields side by side.
export type FieldRow = { kind: 'entry'; entry: MadocModelFields[number] } | { kind: 'row'; terms: string[] };

// Madoc's model editor has no layout setting, and grouping fields in an entity would split them into
// a separate export file. So a range is recognised by its terms instead: two adjacent fields named
// '<prefix>From' and '<prefix>To' (any case, optionally '_' or '-' before from/to) share one row.
const RANGE_TERM = /^(.+?)[_-]?(from|to)$/i;

function rangePart(entry: MadocModelFields[number] | undefined): { prefix: string; end: string } | null {
  if (typeof entry !== 'string') return null;
  const match = RANGE_TERM.exec(entry);
  return match ? { prefix: match[1].toLowerCase(), end: match[2].toLowerCase() } : null;
}

export function groupRangeFields(fields: MadocModelFields): FieldRow[] {
  const rows: FieldRow[] = [];
  for (let i = 0; i < fields.length; i++) {
    const entry = fields[i];
    const next = fields[i + 1];
    const from = rangePart(entry);
    const to = rangePart(next);
    if (from?.end === 'from' && to?.end === 'to' && from.prefix === to.prefix) {
      rows.push({ kind: 'row', terms: [entry as string, next as string] });
      i++;
    } else {
      rows.push({ kind: 'entry', entry });
    }
  }
  return rows;
}

// A block of the form: a row, or a titled section with rows.
export type FormBlock = FieldRow | { kind: 'section'; title: MultilingualText; rows: FieldRow[] };

const termOf = (entry: MadocModelFields[number]) => (Array.isArray(entry) ? entry[0] : entry);

// Lays out a model's fields with a form layout (see form-layout.ts in shared). A term the model
// does not have is skipped, because the layout may have been made for a copy of the model with
// other fields; a section left empty is dropped. The fields the layout does not place come last,
// with the From/To rule, so a field added to the model later never disappears from the form.
export function applyFormLayout(items: FormLayoutItem[], fields: MadocModelFields): FormBlock[] {
  const entryByTerm = new Map(fields.map(entry => [termOf(entry), entry]));
  const placed = new Set<string>();

  const toRows = (terms: string[]): FieldRow[] => {
    const known = terms.filter(term => entryByTerm.has(term) && !placed.has(term));
    known.forEach(term => placed.add(term));
    const entries = known.map(term => entryByTerm.get(term)!);
    // A group of fields (an entity) is a block of its own, so a row with one is split up again.
    if (entries.length === 1 || entries.some(Array.isArray)) {
      return entries.map(entry => ({ kind: 'entry', entry }));
    }
    return entries.length > 0 ? [{ kind: 'row', terms: known }] : [];
  };

  const blocks = items.flatMap((item): FormBlock[] => {
    if (item.kind === 'row') return toRows(item.terms);
    const rows = item.rows.flatMap(row => toRows(row.terms));
    return rows.length > 0 ? [{ kind: 'section', title: item.title, rows }] : [];
  });

  return [...blocks, ...groupRangeFields(fields.filter(entry => !placed.has(termOf(entry))))];
}

// Every capture model's top-level structure is technically a 'choice' (Madoc's model editor always
// wraps it that way), even when there's only one "Default" model and no real branching — the admin
// UI hides this single-item case from editors, so we skip it here too instead of showing the user
// a "pick one" screen with exactly one button.
export function resolveSingleChoice(node: MadocStructureNodeDto): MadocStructureNodeDto {
  while (node.type === 'choice' && node.items.length === 1) {
    node = node.items[0];
  }
  return node;
}

// A choice whose own profile includes 'tabs' (the "tabs" toggle in Madoc's model editor) is not a
// real choice: its models are shown together, as sections. Each item first goes through
// resolveSingleChoice, so a nested choice with a single item still counts as its model.
export function resolveSectionModels(node: MadocStructureNodeDto): Array<MadocStructureNodeDto & { type: 'model' }> | null {
  if (node.type !== 'choice' || !node.profile?.includes('tabs')) return null;
  return node.items
    .map(resolveSingleChoice)
    .filter((item): item is MadocStructureNodeDto & { type: 'model' } => item.type === 'model');
}
