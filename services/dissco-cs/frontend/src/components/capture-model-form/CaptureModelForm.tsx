import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuArrowLeft, LuCircleHelp } from 'react-icons/lu';
import { SavedNotice } from '../ui/SavedNotice';
import { FormFieldOptionsMap, FormLayoutItem, MadocCaptureModelDto, MadocStructureNodeDto, MadocAnnotationDocumentDto } from '@dissco-cs/shared-types';
import { DocumentPath } from '../../utility/annotation-document';
import { applyFormLayout, collectMissingRequiredLabels, hasVisibleRequiredField, resolveSectionModels, resolveSingleChoice } from './capture-model-rules';
import { Fieldset } from './Fieldset';
import { FormBlocks } from './FormBlocks';
import { ModelFields } from './ModelFields';
import { InvalidFieldsContext, InvalidKind } from './invalid-fields';
import { FieldErrorText } from '../ui/FormField';
import { SelectorControls } from './SelectorControl';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';

export interface CaptureModelFormProps {
  model: MadocCaptureModelDto;
  document: MadocAnnotationDocumentDto;
  onChange: (path: DocumentPath, value: unknown) => void;
  onSaveDraft: () => void;
  onSubmit: () => void;
  saving?: boolean;
  /** Brief success message shown next to the save/submit buttons after a successful save. */
  confirmation?: string | null;
  /** Fires whenever the resolved 'model' node changes (immediately if structure has no choice step) — the caller needs this node's `fields`/`id` to submit a revision. */
  onActiveStructureChange?: (node: MadocStructureNodeDto & { type: 'model' }) => void;
  /** Path of the field currently being drawn on the image, if any — drives the "draw"/"cancel" control on that field's row. */
  drawingPath?: DocumentPath | null;
  /** User clicked the draw button of a field that has a selector. */
  onRequestDraw?: (path: DocumentPath) => void;
  /** User cancelled the in-progress draw. */
  onCancelDraw?: () => void;
  /** User cleared a previously drawn region. */
  onClearSelector?: (path: DocumentPath) => void;
  /** Shows the form read-only, with a banner. */
  readOnly?: boolean;
  /** Text of the banner at the top of the form when readOnly is true. */
  readOnlyBanner?: string;
  /** Opens the Uitleg panel at a field's help (key from fieldHelpKey). */
  onShowHelp?: (helpKey: string) => void;
  /** The project's form layout; it replaces Madoc's own order and sections. Without one the form follows the model. */
  layout?: FormLayoutItem[];
  /** The layout's settings per field (e.g. a partial date). */
  fieldOptions?: FormFieldOptionsMap;
  /** Whether a field holds input that cannot be stored yet (a 'date' in invalid-fields.ts); the caller skips its autosave meanwhile. */
  onInvalidChange?: (hasInvalid: boolean) => void;
}

export function CaptureModelForm({
  model,
  document,
  onChange,
  onSaveDraft,
  onSubmit,
  saving,
  confirmation,
  onActiveStructureChange,
  drawingPath,
  onRequestDraw,
  onCancelDraw,
  onClearSelector,
  readOnly,
  readOnlyBanner,
  onShowHelp,
  layout,
  fieldOptions,
  onInvalidChange,
}: CaptureModelFormProps) {
  const { t } = useTranslation('dissco-cs');
  const selectorControls: SelectorControls = { drawingPath, onRequestDraw, onCancelDraw, onClearSelector };
  // A choice node just picks between alternative 'model' nodes — this stack lets the user
  // step back through nested choices instead of re-rendering a separate "choice screen".
  const [stack, setStack] = useState<MadocStructureNodeDto[]>([resolveSingleChoice(model.structure)]);

  useEffect(() => {
    setStack([resolveSingleChoice(model.structure)]);
  }, [model]);

  const current = stack[stack.length - 1];
  const [missingRequired, setMissingRequired] = useState<string[]>([]);
  // Invalid fields (see invalid-fields.ts): report key -> what is wrong.
  const [invalidKinds, setInvalidKinds] = useState<ReadonlyMap<string, InvalidKind>>(new Map());
  const [showInvalid, setShowInvalid] = useState(false);
  const reportInvalid = useCallback(
    (key: string, kind: InvalidKind | null) =>
      setInvalidKinds(prev => {
        if ((prev.get(key) ?? null) === kind) return prev;
        const next = new Map(prev);
        if (kind) next.set(key, kind);
        else next.delete(key);
        return next;
      }),
    []
  );
  // Once every field is fixed, the message waits for the next submit again, instead of showing
  // while the volunteer is still typing another date. Set during render, as React advises for
  // state that follows other state.
  if (showInvalid && invalidKinds.size === 0) setShowInvalid(false);

  const invalidFields = useMemo(() => ({ report: reportInvalid, showInvalid }), [reportInvalid, showInvalid]);

  const kinds = [...invalidKinds.values()];
  const hasInvalidDate = kinds.includes('date');
  const hasInvalidFormat = kinds.includes('format');
  useEffect(() => {
    onInvalidChange?.(hasInvalidDate);
  }, [hasInvalidDate, onInvalidChange]);

  const handleSaveDraft = () => {
    setShowInvalid(hasInvalidDate);
    if (hasInvalidDate) return;
    onSaveDraft();
  };

  // Non-null when `current` is a choice opted into 'tabs' — its models are shown together as
  // sections instead of a pick-one-then-navigate screen. See resolveSectionModels above.
  // Memoized so the array stays referentially stable across renders (it only depends on
  // `current`) — otherwise combinedSectionsModel/activeModel below would recompute every render,
  // re-firing the onActiveStructureChange effect and looping the component into a render storm.
  const sectionModels = useMemo(() => resolveSectionModels(current), [current]);

  // Sections mode has no single 'model' node to report/submit against, so its models' fields are
  // combined into one synthetic model — memoized so the object stays stable across renders (it
  // only depends on `current`), matching how `current` itself is already stable per stack entry.
  const combinedSectionsModel = useMemo<(MadocStructureNodeDto & { type: 'model' }) | null>(() => {
    if (!sectionModels) return null;
    return { id: current.id, label: current.label, type: 'model', fields: sectionModels.flatMap(m => m.fields) };
  }, [sectionModels, current]);

  const activeModel = current.type === 'model' ? current : combinedSectionsModel;

  // With a layout, the fields of every Madoc section are laid out together in its own sections.
  const layoutBlocks = useMemo(() => (layout && activeModel ? applyFormLayout(layout, activeModel.fields) : null), [layout, activeModel]);

  useEffect(() => {
    if (activeModel) onActiveStructureChange?.(activeModel);
  }, [activeModel, onActiveStructureChange]);

  const handleSubmit = () => {
    if (!activeModel) return;
    const missing = collectMissingRequiredLabels(activeModel.fields, document);
    setMissingRequired(missing);
    setShowInvalid(invalidKinds.size > 0);
    if (missing.length > 0 || invalidKinds.size > 0) return;
    onSubmit();
  };

  if (current.type === 'choice' && !sectionModels) {
    return (
      <div className="flex flex-col h-full">
        {readOnly && readOnlyBanner && (
          <div className="px-5 py-3 bg-attention-50 border-b border-attention-200 text-attention-800 text-[0.88rem] font-medium flex-shrink-0">
            {readOnlyBanner}
          </div>
        )}
        <div className={`p-5 ${readOnly ? 'pointer-events-none opacity-60 select-none' : ''}`}>
          {stack.length > 1 && (
            <button className="text-[0.85rem] text-cs-primary mb-3 inline-flex items-center gap-1" onClick={() => setStack(s => s.slice(0, -1))}>
              <LuArrowLeft aria-hidden="true" /> {t('annotate_choice_back')}
            </button>
          )}
          <p className="text-[0.95rem] font-medium mb-3">{current.label}</p>
          <div className="flex flex-col gap-2">
            {current.items.map(item => (
              <button
                key={item.id}
                className="px-4 py-2 bg-surface border border-cs-primary text-cs-primary rounded text-[0.9rem] text-left hover:bg-cs-primary hover:text-white"
                onClick={() => setStack(s => [...s, resolveSingleChoice(item)])}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <InvalidFieldsContext.Provider value={invalidFields}>
      <div className="flex flex-col h-full">
        {readOnly && readOnlyBanner && (
          <div className="px-5 py-3 bg-attention-50 border-b border-attention-200 text-attention-800 text-[0.88rem] font-medium flex-shrink-0">
            {readOnlyBanner}
          </div>
        )}
        {stack.length > 1 && (
          <div className="px-5 pt-3">
            <button className="text-[0.85rem] text-cs-primary inline-flex items-center gap-1" onClick={() => setStack(s => s.slice(0, -1))}>
              <LuArrowLeft aria-hidden="true" /> {t('annotate_other_choice')}
            </button>
          </div>
        )}
        <div className={`flex-1 min-h-0 px-5 py-5 pb-2 overflow-y-auto ${readOnly ? 'pointer-events-none opacity-60 select-none' : ''}`}>
          {activeModel && hasVisibleRequiredField(activeModel.fields, document) && (
            <p className="text-[0.78rem] text-muted mb-3">
              <span className="text-danger-700">*</span> {t('annotate_required_legend')}
            </p>
          )}
          {layoutBlocks ? (
            <FormBlocks
              blocks={layoutBlocks}
              document={document}
              pathPrefix={[]}
              onChange={onChange}
              selectorControls={selectorControls}
              onShowHelp={onShowHelp}
              fieldOptions={fieldOptions}
            />
          ) : sectionModels
            ? sectionModels.map(sectionModel => (
                <Fieldset
                  key={sectionModel.id}
                  label={sectionModel.label}
                  required={false}
                  action={
                    onShowHelp && sectionModels.length > 1 && sectionModel.instructions?.trim() ? (
                      <IconButton
                        icon={LuCircleHelp}
                        label={t('annotate_field_help_label', { label: sectionModel.label })}
                        onClick={() => onShowHelp(sectionModel.id)}
                      />
                    ) : undefined
                  }
                >
                  <ModelFields
                    fields={sectionModel.fields}
                    document={document}
                    pathPrefix={[]}
                    onChange={onChange}
                    selectorControls={selectorControls}
                    onShowHelp={onShowHelp}
                  />
                </Fieldset>
              ))
            : current.type === 'model' && (
                <ModelFields
                  fields={current.fields}
                  document={document}
                  pathPrefix={[]}
                  onChange={onChange}
                  selectorControls={selectorControls}
                  onShowHelp={onShowHelp}
                />
              )}
        </div>
        {!readOnly && (
          <div className="px-5 py-3 border-t border-line-strong bg-surface-subtle">
            {missingRequired.length > 0 && (
              <p className="text-[0.8rem] text-danger-700 mb-2">
                {t('annotate_missing_required', { labels: missingRequired.join(', ') })}
              </p>
            )}
            {showInvalid && (hasInvalidDate || hasInvalidFormat) && (
              <div className="mb-2">
                {hasInvalidDate && <FieldErrorText>{t('annotate_invalid_dates')}</FieldErrorText>}
                {hasInvalidFormat && <FieldErrorText>{t('annotate_invalid_formats')}</FieldErrorText>}
              </div>
            )}
            <div className="flex gap-2 items-center flex-wrap">
              <Button variant="secondary" size="sm" className="flex-shrink-0" onClick={handleSaveDraft} disabled={saving}>
                {t('task_save_draft')}
              </Button>
              <Button size="sm" className="flex-shrink-0" onClick={handleSubmit} disabled={saving}>
                {t('task_submit')}
              </Button>
              {confirmation && <SavedNotice>{confirmation}</SavedNotice>}
            </div>
          </div>
        )}
      </div>
    </InvalidFieldsContext.Provider>
  );
}
