import { useMemo } from 'react';
import { FormFieldOptionsMap, FormLayoutFieldDto, FormLayoutItem } from '@dissco-cs/shared-types';
import { FormBlocks } from '../../../components/capture-model-form/FormBlocks';
import { applyFormLayout } from '../../../components/capture-model-form/capture-model-rules';
import { previewModel } from './form-layout-editor';

const ignoreChange = () => undefined;

// The form as a volunteer will see it with this layout, drawn by the same components as the
// annotation page, with empty fields. It only shows: typing in it changes nothing.
export function FormLayoutPreview({ items, fields, fieldOptions }: {
  items: FormLayoutItem[];
  fields: FormLayoutFieldDto[];
  fieldOptions: FormFieldOptionsMap;
}) {
  const preview = useMemo(() => previewModel(fields), [fields]);
  const blocks = useMemo(() => applyFormLayout(items, preview.fields), [items, preview]);

  return (
    <div className="pointer-events-none select-none bg-surface border border-line rounded p-4">
      <FormBlocks blocks={blocks} document={preview.document} pathPrefix={[]} onChange={ignoreChange} selectorControls={{}} fieldOptions={fieldOptions} />
    </div>
  );
}
