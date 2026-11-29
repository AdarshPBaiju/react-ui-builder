import React, { useCallback, useMemo } from 'react';
import type { FieldNode } from '../../core/schemas/form.schema';
import type { RuleContext } from '../../core/schemas/expression.types';
import { evaluateCondition } from '../../core/engines/rule-engine/expression';
import { evaluatePermission } from '../../core/engines/rule-engine/permissions';
import type { FormStore } from '../../core/engines/form-engine/form-store';
import type { FormIssue } from '../../core/engines/validation-engine/issue-store';
import { useFieldIssues, useFormFieldValue } from '../hooks/useFormEngine';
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
    const formValues = store.getSnapshot().values;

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
      },
      [store, path, validationTiming]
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
      isReadOnlyMode || (field.readOnlyWhen && evaluateCondition(field.readOnlyWhen, ruleCtx, false))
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
            case 'switch':
              return <BooleanLikeField {...commonProps} />;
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
