import { useMemo } from 'react';
import {
  compileEntityDetailSchema,
  compileEntityFormSchema,
  type EntitySchema,
} from '../../core/schemas/entity.schema';
import type { PermissionContext } from '../../core/schemas/expression.types';
import { FormStore } from '../../core/engines/form-engine/form-store';
import { FormRenderer } from '../form/FormRenderer';
import { DetailPageRenderer } from './DetailPageRenderer';

export interface EntityViewRendererProps<TRecord = Record<string, unknown>> {
  entity: EntitySchema<TRecord>;
  mode: 'create' | 'edit' | 'detail' | 'quickDrawer';
  record?: TRecord & Record<string, unknown>;
  permCtx?: PermissionContext;
  onSubmitForm?: (values: Record<string, unknown>) => void;
  onInlinePatch?: (key: string, nextVal: unknown) => Promise<void> | void;
  onAuditReveal?: (key: string) => void;
}

export function EntityViewRenderer<TRecord = Record<string, unknown>>({
  entity,
  mode,
  record = {} as TRecord & Record<string, unknown>,
  permCtx,
  onSubmitForm,
  onInlinePatch,
  onAuditReveal,
}: EntityViewRendererProps<TRecord>) {
  const formSchema = useMemo(
    () =>
      mode === 'create' || mode === 'edit'
        ? compileEntityFormSchema(entity, mode, record)
        : null,
    [entity, mode, record]
  );

  const formStore = useMemo(
    () => (formSchema ? new FormStore(formSchema, permCtx) : null),
    [formSchema, permCtx]
  );

  const detailSchema = useMemo(
    () =>
      mode === 'detail' || mode === 'quickDrawer'
        ? compileEntityDetailSchema(entity, mode)
        : null,
    [entity, mode]
  );

  if ((mode === 'create' || mode === 'edit') && formSchema && formStore) {
    return (
      <FormRenderer
        schema={formSchema}
        store={formStore}
        onSubmit={onSubmitForm}
      />
    );
  }

  if (detailSchema) {
    return (
      <DetailPageRenderer
        schema={detailSchema}
        record={record}
        permCtx={permCtx}
        onInlinePatch={onInlinePatch}
        onAuditReveal={onAuditReveal}
      />
    );
  }

  return null;
}
