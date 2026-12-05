import { useEffect, useMemo, useRef } from 'react';
import type { FieldNode, FormSchema } from '../../core/schemas/form.schema';
import { FormStore } from '../../core/engines/form-engine/form-store';
import { useFormFieldValue } from '../hooks/useFormEngine';
import { FormStoreProvider } from '../hooks/useLegacyFieldBridge';
import { FieldRenderer } from '../fields/FieldRenderer';

export interface SchemaFieldControlProps {
  field: Omit<FieldNode, 'kind'> & { kind?: 'field' };
  value: unknown;
  onChange: (value: unknown) => void;
  className?: string;
}

/** Render one controlled field through the same FormSchema and field engine as a full form. */
export function SchemaFieldControl({ field, value, onChange, className = '' }: SchemaFieldControlProps) {
  const fieldNode: FieldNode = { ...field, kind: 'field', uiOverride: { size: 'sm', labelPlacement: 'hidden', ...field.uiOverride } };
  const schemaKey = JSON.stringify(fieldNode);
  const schema = useMemo<FormSchema>(() => ({ id: `schema-control-${fieldNode.name}`, displayMode: 'inline-edit', layout: [fieldNode], initialValues: { [fieldNode.name]: value }, showUndoRedo: false }), [schemaKey]);
  const store = useMemo(() => new FormStore(schema), [schema]);
  const fieldValue = useFormFieldValue(store, fieldNode.name);
  const pendingExternalSync = useRef<{ value: unknown } | null>(null);

  useEffect(() => {
    if (Object.is(store.getFieldValue(fieldNode.name), value)) return;
    pendingExternalSync.current = { value };
    store.setValue(fieldNode.name, value, { discrete: true });
  }, [fieldNode.name, store, value]);
  useEffect(() => {
    if (pendingExternalSync.current) {
      if (Object.is(fieldValue, pendingExternalSync.current.value)) pendingExternalSync.current = null;
      return;
    }
    if (!Object.is(fieldValue, value)) onChange(fieldValue);
  }, [fieldValue, onChange, value]);

  return <div className={className}>
    <FormStoreProvider store={store}>
      <FieldRenderer store={store} field={fieldNode} path={fieldNode.name} />
    </FormStoreProvider>
  </div>;
}
