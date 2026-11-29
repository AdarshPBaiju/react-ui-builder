import type { FieldType } from '../ui-engine/core/schemas/form.schema';

export interface CustomRegistrySetup {
  fields: Partial<Record<FieldType | string, React.ComponentType<any>>>;
  blocks: Record<string, React.ComponentType<any>>;
}

export const hostCustomRegistry: CustomRegistrySetup = {
  fields: {},
  blocks: {},
};
