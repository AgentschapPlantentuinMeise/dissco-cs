import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuCircleHelp } from 'react-icons/lu';
import { FormFieldOptions, MadocBaseFieldDto, NOT_STATED_FIELD_TYPES, isRequired } from '@dissco-cs/shared-types';
import { fieldRegistry } from './fields/registry';
import { NotStatedField } from './fields/NotStatedField';
import { DocumentPath, fieldHelpKey, pathsEqual } from '../../utility/annotation-document';
import { SelectorControl, SelectorControls } from './SelectorControl';
import { IconButton } from '../ui/IconButton';

interface FieldInputProps {
  field: MadocBaseFieldDto;
  path: DocumentPath;
  onChange: (path: DocumentPath, value: unknown) => void;
  selectorControls: SelectorControls;
  onShowHelp?: (helpKey: string) => void;
  options?: FormFieldOptions;
}

// One field of the form: its label, help button, input and draw control.
export function FieldInput({ field, path, onChange, selectorControls, onShowHelp, options }: FieldInputProps) {
  const { t } = useTranslation('dissco-cs');
  // State, not a ref: the field must render again once the spot exists, to put its action in it.
  const [labelSlot, setLabelSlot] = useState<HTMLElement | null>(null);
  const FieldComponent = fieldRegistry[field.type];
  const labelText = (
    <>
      {field.label}
      {isRequired(field.required) && <span className="text-danger-700"> *</span>}
    </>
  );
  const helpButton = onShowHelp && field.description?.trim() && (
    <IconButton
      icon={LuCircleHelp}
      label={t('annotate_field_help_label', { label: field.label })}
      onClick={() => onShowHelp(fieldHelpKey(path))}
    />
  );
  const selectorControl = field.selector && (
    <SelectorControl
      path={path}
      hasRegion={!!field.selector.state}
      isDrawing={pathsEqual(selectorControls.drawingPath, path)}
      controls={selectorControls}
    />
  );

  // A single checkbox reads as "[ ] text": the label wraps the box, so clicking the text toggles it.
  if (field.type === 'checkbox-field' && FieldComponent) {
    return (
      <div className="mb-4">
        <div className="flex items-center gap-0.5">
          <label className="flex items-center gap-2 text-[0.85rem] font-medium cursor-pointer">
            <FieldComponent field={field} path={path} onChange={onChange} options={options} />
            <span>{labelText}</span>
          </label>
          {helpButton}
        </div>
        {selectorControl}
      </div>
    );
  }

  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center gap-0.5 mb-1">
        <label className="block text-[0.85rem] font-medium">{labelText}</label>
        {helpButton}
        <span ref={setLabelSlot} className="ml-auto" />
      </div>
      {FieldComponent && options?.notStatedValue && NOT_STATED_FIELD_TYPES.includes(field.type) ? (
        <NotStatedField value={field.value} notStatedValue={options.notStatedValue} onChange={value => onChange(path, value)}>
          <FieldComponent field={field} path={path} onChange={onChange} options={options} labelSlot={labelSlot} />
        </NotStatedField>
      ) : FieldComponent ? (
        <FieldComponent field={field} path={path} onChange={onChange} options={options} labelSlot={labelSlot} />
      ) : (
        <p className="text-[0.8rem] text-muted">{t('annotate_field_type_unsupported', { type: field.type })}</p>
      )}
      {selectorControl}
    </div>
  );
}
