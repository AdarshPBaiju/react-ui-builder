import React, { createContext, useContext, useMemo } from 'react';
import type { FieldNode, FieldType } from '../../core/schemas/form.schema';

export interface FieldComponentProps {
  field: FieldNode;
  path: string;
  value: unknown;
  onChange: (val: unknown, options?: { discrete?: boolean }) => void;
  onBlur: () => void;
  disabled: boolean;
  readOnly: boolean;
  hasError: boolean;
  describedById?: string;
}

export type FieldRendererComponent = React.ComponentType<FieldComponentProps>;
export type BlockRendererComponent = React.ComponentType<any>;

export interface ComponentRegistryValue {
  fields: Partial<Record<FieldType | string, FieldRendererComponent>>;
  blocks: Record<string, BlockRendererComponent>;
}

const RegistryContext = createContext<ComponentRegistryValue>({ fields: {}, blocks: {} });

export const RegistryProvider: React.FC<{
  fields?: Partial<Record<FieldType | string, FieldRendererComponent>>;
  blocks?: Record<string, BlockRendererComponent>;
  children: React.ReactNode;
}> = ({ fields = {}, blocks = {}, children }) => {
  const parent = useContext(RegistryContext);
  const merged = useMemo<ComponentRegistryValue>(
    () => ({
      fields: { ...parent.fields, ...fields },
      blocks: { ...parent.blocks, ...blocks },
    }),
    [parent, fields, blocks]
  );

  return <RegistryContext.Provider value={merged}>{children}</RegistryContext.Provider>;
};

export function useComponentRegistry(): ComponentRegistryValue {
  return useContext(RegistryContext);
}
