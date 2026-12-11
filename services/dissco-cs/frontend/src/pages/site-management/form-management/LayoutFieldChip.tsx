import { ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDraggable } from '@dnd-kit/core';
import { LuGripVertical, LuSettings2 } from 'react-icons/lu';
import { FormFieldOptions, MAX_NOT_STATED_VALUE_LENGTH } from '@dissco-cs/shared-types';
import { IconButton } from '../../../components/ui/IconButton';
import { Tag } from '../../../components/ui/Tag';
import { FormField } from '../../../components/ui/FormField';
import { inputClass } from '../../../components/ui/input-styles';
import { resolveTextFormat, textFormatLabel } from '../../../components/capture-model-form/text-format';
import { fieldOptionChoices, isAboveItsSource, setFieldOptions } from './form-layout-editor';
import type { LayoutEditing } from './LayoutDropZones';

// A field of the layout editor that can be dragged, with mouse or keyboard (space to pick up,
// arrows to move, space to drop). It says when the field is not in every project of the form, or
// not in the form at all (the layout may be a copy made for another form). A field with settings
// (partial date, "Not stated" value) gets a button that opens them below the field. Tags name the
// field it depends on (orange when it sits above that field on the form) and its input format.
export function LayoutFieldChip({ term, editing }: { term: string; editing: LayoutEditing }) {
  const { t } = useTranslation('dissco-cs');
  const [open, setOpen] = useState(false);
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: term });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;
  const { projectCount, fieldOptions, onFieldOptionsChange } = editing;
  const field = editing.fields.find(candidate => candidate.term === term);
  const options = fieldOptions[term] ?? {};
  const choices = field ? fieldOptionChoices(field.type) : null;
  const hasChoices = !!choices && (choices.partialDate || choices.notStatedValue);
  const showOptionTags = hasChoices && !open && !!(options.partialDate || options.notStatedValue);
  const source = field?.dependsOn;
  // A source field that is not in the form (another copy of the model) is shown by its term.
  const sourceLabel = source && (editing.fields.find(candidate => candidate.term === source)?.label ?? source);
  const aboveSource = isAboveItsSource(editing.items, editing.fields, term);
  const format = field && resolveTextFormat(field);
  const onOptionsChange = (next: FormFieldOptions) => field && onFieldOptionsChange(setFieldOptions(fieldOptions, term, field.type, next));

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`flex flex-col flex-1 min-w-0 bg-surface border border-line-strong rounded px-2 py-1.5 text-sm cursor-grab focus-visible:outline focus-visible:outline-2 focus-visible:outline-cs-accent ${
        isDragging ? 'relative z-10 shadow-md cursor-grabbing' : ''
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <LuGripVertical aria-hidden="true" className="flex-shrink-0 text-subtle" />
        <span className="flex flex-col min-w-0">
          <span className="font-medium truncate">
            {field?.label ?? term}
            {field?.required && <span className="text-danger-700"> *</span>}
          </span>
          <span className="font-mono text-xs text-muted truncate">{term}</span>
        </span>
        {!field && <span className="ml-auto flex-shrink-0 text-xs font-semibold text-attention-800">{t('sm_form_layouts_not_in_form')}</span>}
        {field && field.inProjects < projectCount && (
          <span className="ml-auto flex-shrink-0 text-xs font-semibold text-attention-800">
            {t('sm_form_layouts_in_projects', { count: field.inProjects, total: projectCount })}
          </span>
        )}
        {field && hasChoices && (
          <StopDrag className={field.inProjects < projectCount ? 'flex-shrink-0' : 'ml-auto flex-shrink-0'}>
            <IconButton icon={LuSettings2} label={t('sm_form_layouts_field_options', { label: field.label })} onClick={() => setOpen(!open)} />
          </StopDrag>
        )}
      </div>

      {(showOptionTags || sourceLabel || format) && (
        <span className="flex flex-wrap gap-1 mt-1 pl-6">
          {sourceLabel && (
            <Tag tone={aboveSource ? 'attention' : undefined}>
              {t(aboveSource ? 'sm_form_layouts_above_source' : 'sm_form_layouts_depends_on', { label: sourceLabel })}
            </Tag>
          )}
          {format && <Tag>{t('sm_form_layouts_field_format', { format: textFormatLabel(format, key => t(key)) })}</Tag>}
          {showOptionTags && options.partialDate && <Tag>{t('sm_form_layouts_option_partial_date')}</Tag>}
          {showOptionTags && options.notStatedValue && <Tag>{t('sm_form_layouts_option_not_stated_tag', { value: options.notStatedValue })}</Tag>}
        </span>
      )}

      {hasChoices && open && (
        <StopDrag className="flex flex-col gap-2 mt-2 pt-2 pl-6 border-t border-line-subtle cursor-default">
          {choices?.partialDate && (
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={!!options.partialDate} onChange={e => onOptionsChange({ ...options, partialDate: e.target.checked || undefined })} />
              {t('sm_form_layouts_option_partial_date')}
            </label>
          )}
          {choices?.notStatedValue && (
            <FormField label={t('sm_form_layouts_option_not_stated')}>
              <input
                type="text"
                value={options.notStatedValue ?? ''}
                onChange={e => onOptionsChange({ ...options, notStatedValue: e.target.value })}
                maxLength={MAX_NOT_STATED_VALUE_LENGTH}
                placeholder="unknown"
                className={`${inputClass} w-48 max-w-full`}
              />
              <span className="text-xs text-muted">{t('sm_form_layouts_option_not_stated_hint')}</span>
            </FormField>
          )}
        </StopDrag>
      )}
    </div>
  );
}

// The whole chip is the drag handle, also for the keyboard (space picks it up). Controls inside it
// keep their pointer and key presses to themselves, or typing a space or clicking would start a drag.
function StopDrag({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={className} onPointerDown={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
      {children}
    </div>
  );
}
