import type { FieldNode, FormLayoutNode, FormSchema } from './form.schema';
import type { PageSchema } from './page.schema';

type FieldValueType<TField extends FieldNode> = TField['type'] extends 'number' | 'currency' | 'slider' | 'rating'
  ? number
  : TField['type'] extends 'checkbox' | 'switch'
    ? boolean
    : TField['type'] extends 'multi-select' | 'checkbox-group' | 'tags'
      ? string[]
      : unknown;

type ExtractFields<TNodes extends readonly FormLayoutNode[]> = TNodes[number] extends infer TNode
  ? TNode extends FieldNode
    ? TNode
    : never
  : never;

export type InferFormValues<TSchema extends { layout: readonly FormLayoutNode[] }> = {
  [K in ExtractFields<TSchema['layout']> as K['name']]: FieldValueType<K>;
} & Record<string, unknown>;

/**
 * Type-preserving schema builder for FormSchema.
 */
export function defineForm<const T extends FormSchema>(schema: T): T {
  return schema;
}

/**
 * Type-preserving schema builder for PageSchema.
 */
export function definePage<const T extends PageSchema>(schema: T): T {
  return schema;
}
