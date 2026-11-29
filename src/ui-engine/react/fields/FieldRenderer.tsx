import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import type { FieldNode } from '../../core/schemas/form.schema';
import type { RuleContext } from '../../core/schemas/expression.types';
import { evaluateCondition } from '../../core/engines/rule-engine/expression';
import { evaluatePermission } from '../../core/engines/rule-engine/permissions';
import type { FormStore } from '../../core/engines/form-engine/form-store';
import type { FormIssue } from '../../core/engines/validation-engine/issue-store';
import { useFieldIssues, useFormFieldLock, useFormFieldValue } from '../hooks/useFormEngine';
import { useEngine } from '../providers/EngineProvider';
import { useComponentRegistry } from '../providers/RegistryProvider';
import { useUIControl } from '../providers/UIControlProvider';
import { FieldWrapper } from './FieldWrapper';
import { BooleanLikeField, CurrencyField, NumericLikeField, RadioGroupField, TextLikeField } from './CoreFields';
import { PhoneField } from './PhoneField';
import { TreeSelectField } from './TreeSelectField';
import { AdvancedSelectField } from './AdvancedSelectField';
import { TemporalSegmentInput } from './temporal/TemporalSegmentInput';
import { ColorTriggerInput } from './color/ColorTriggerInput';
import { FileUploadField } from './file/FileUploadField';
import { SignaturePadField } from './SignaturePadField';
import { ImageMarkerField } from './ImageMarkerField';
import { OtpInputField, RichCodeField, TagInputField } from './StructuredEntryFields';
import { RichTextField } from './RichTextField';
import { SwitchField } from './switch/SwitchField';
import { WebcamAvatarField } from './WebcamAvatarField';
import { TableFormField } from '../table-form/TableFormField';

export interface FieldRendererProps {
  store: FormStore;
  field: FieldNode;
  path: string;
  row?: Record<string, unknown>;
  groupDisabled?: boolean;
  excludedSiblingValues?: Set<unknown>;
  onOpenQuickCreate?: (query: string) => void;
}

/**
 * Leaf-level reactive field renderer. Subscribes strictly to `path` via
 * useSyncExternalStore and stabilizes handler/context refs for React.memo children.
 */
export const FieldRenderer: React.FC<FieldRendererProps> = React.memo(
  ({ store, field, path, row, groupDisabled = false, excludedSiblingValues, onOpenQuickCreate }) => {
    const { adapters } = useEngine();
    const { resolved, config } = useUIControl();
    const registry = useComponentRegistry();

    const value = useFormFieldValue(store, path);
    const issues = useFieldIssues(store, path);
    const lockState = useFormFieldLock(store, path);
    const formValues = store.getSnapshot().values;
    const fkAbortRef = useRef<AbortController | null>(null);
    const didInitBindingsRef = useRef(false);

    useEffect(() => {
      if (didInitBindingsRef.current || !field.selectionBindings?.length) return;
      didInitBindingsRef.current = true;
      const matchedOpt = field.options?.find((o) => Object.is(o.value, value));
      const record = matchedOpt
        ? { ...(matchedOpt as unknown as Record<string, unknown>), ...(matchedOpt.meta ?? {}) }
        : null;
      store.applySelectionBindings(path, value, field.selectionBindings, record, true);
    }, [field.selectionBindings, field.options, path, store, value]);

    useEffect(() => () => fkAbortRef.current?.abort(), []);

    const ruleCtx = useMemo<RuleContext>(
      () => ({
        values: formValues,
        row,
        permissions: adapters.permissions,
      }),
      [formValues, row, adapters.permissions]
    );

    const validationTiming = resolved.forms.errors.validationTiming;

    const handleChange = useCallback(
      (nextVal: unknown, opts?: { discrete?: boolean }) => {
        store.setValue(path, nextVal, {
          discrete: opts?.discrete,
          validate: validationTiming === 'onChange',
        });

        if (field.selectionBindings?.length) {
          const matchedOpt = field.options?.find((o) => Object.is(o.value, nextVal));
          const syncRecord = matchedOpt
            ? { ...(matchedOpt as unknown as Record<string, unknown>), ...(matchedOpt.meta ?? {}) }
            : null;
          store.applySelectionBindings(path, nextVal, field.selectionBindings, syncRecord, false);

          const asyncFetcher = field.selectionBindings.find((b) => typeof b.fetchRecord === 'function');
          if (asyncFetcher?.fetchRecord && nextVal !== null && nextVal !== undefined && nextVal !== '') {
            fkAbortRef.current?.abort();
            const ctrl = new AbortController();
            fkAbortRef.current = ctrl;
            void asyncFetcher
              .fetchRecord(nextVal, ctrl.signal)
              .then((fetched) => {
                if (ctrl.signal.aborted || !fetched) return;
                store.applySelectionBindings(path, nextVal, field.selectionBindings!, fetched, false);
              })
              .catch(() => {});
          }
        }
      },
      [store, path, validationTiming, field.selectionBindings, field.options]
    );

    const handleBlur = useCallback(() => {
      store.setTouched(
        path,
        validationTiming !== 'onSubmit' && validationTiming !== 'onSubmit-then-onChange'
      );
    }, [store, path, validationTiming]);

    const handleQuickFix = useCallback(
      (issue: FormIssue) => {
        if (issue.quickFix && issue.quickFix.applyValue !== undefined) {
          store.setValue(path, issue.quickFix.applyValue, { discrete: true, validate: true });
        }
      },
      [store, path]
    );

    const access = evaluatePermission(field.permissions, adapters.permissions);
    if (access === 'hidden') return null;
    if (field.visibleWhen && !evaluateCondition(field.visibleWhen, ruleCtx, true)) {
      return null;
    }

    const isReadOnlyMode = config.activeMode === 'readOnly-audit' || access === 'readOnly';
    const disabled = Boolean(
      groupDisabled ||
        (field.disabledWhen && evaluateCondition(field.disabledWhen, ruleCtx, false))
    );
    const readOnly = Boolean(
      isReadOnlyMode ||
        lockState?.locked ||
        (field.readOnlyWhen && evaluateCondition(field.readOnlyWhen, ruleCtx, false))
    );
    const required = Boolean(
      field.validation?.required ||
        (field.requiredWhen && evaluateCondition(field.requiredWhen, ruleCtx, false))
    );

    return (
      <FieldWrapper
        field={field}
        path={path}
        value={value}
        required={required}
        masked={access === 'masked'}
        displayMode={store.schema.displayMode}
        issues={issues}
        onQuickFix={handleQuickFix}
        lockState={lockState}
        onUnlockField={() => store.unlockField(path)}
      >
        {({ inputId, describedById, hasError, variantClass }) => {
          const commonProps = {
            field,
            path,
            value,
            onChange: handleChange,
            onBlur: handleBlur,
            disabled,
            readOnly,
            hasError,
            describedById,
            inputId,
            variantClass,
          };

          const CustomComp =
            (field.customType && registry.fields[field.customType]) || registry.fields[field.type];
          if (CustomComp) {
            return <CustomComp {...commonProps} />;
          }

          switch (field.type) {
            case 'currency':
              return <CurrencyField {...commonProps} />;
            case 'number':
            case 'slider':
            case 'rating':
              return <NumericLikeField {...commonProps} />;
            case 'checkbox':
              return <BooleanLikeField {...commonProps} />;
            case 'switch':
              return (
                <SwitchField
                  {...commonProps}
                  displayMode={store.schema.displayMode}
                  store={store}
                  renderRevealNode={(childNode, prefix) =>
                    childNode.kind === 'field' ? (
                      <FieldRenderer
                        field={childNode}
                        path={prefix ? `${prefix}.${childNode.name}` : childNode.name}
                        store={store}
                        row={row}
                        groupDisabled={groupDisabled || !commonProps.value}
                      />
                    ) : null
                  }
                />
              );
            case 'radio-group':
            case 'segmented-control':
              return <RadioGroupField {...commonProps} />;
            case 'phone':
              return <PhoneField {...commonProps} />;
            case 'tree-select':
              return <TreeSelectField {...commonProps} />;
            case 'select':
            case 'multi-select':
            case 'combobox':
            case 'entity-picker':
              return (
                <AdvancedSelectField
                  {...commonProps}
                  ruleContext={ruleCtx}
                  excludedSiblingValues={excludedSiblingValues}
                  onOpenQuickCreate={onOpenQuickCreate}
                />
              );
            case 'date':
            case 'time':
            case 'datetime':
            case 'date-range':
            case 'time-range':
            case 'datetime-range':
            case 'month':
            case 'quarter':
            case 'year':
            case 'multi-date':
              return <TemporalSegmentInput {...commonProps} />;
            case 'color':
            case 'color-gradient':
              return <ColorTriggerInput {...commonProps} />;
            case 'file':
              return <FileUploadField {...commonProps} />;
            case 'signature':
              return <SignaturePadField {...commonProps} />;
            case 'image-marker':
            case 'image-annotation':
              return <ImageMarkerField {...commonProps} />;
            case 'otp':
              return <OtpInputField {...commonProps} />;
            case 'tags':
              return <TagInputField {...commonProps} />;
            case 'richtext':
              return <RichTextField {...commonProps} displayMode={store.schema.displayMode} />;
            case 'webcam-avatar':
              return <WebcamAvatarField {...commonProps} displayMode={store.schema.displayMode} />;
            case 'table-form':
              return (
                <TableFormField
                  {...commonProps}
                  store={store}
                  displayMode={store.schema.displayMode}
                />
              );
            case 'code':
            case 'formula':
            case 'rrule':
              return <RichCodeField {...commonProps} />;
            default:
              return <TextLikeField {...commonProps} />;
          }
        }}
      </FieldWrapper>
    );
  }
);
FieldRenderer.displayName = 'FieldRenderer';
