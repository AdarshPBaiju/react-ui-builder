import type { DetailBlockSchema, DetailSchema } from './detail.schema';
import type { FieldNode, FormLayoutNode, FormSchema } from './form.schema';

export type EntityFieldLayoutNode =
  | { kind: 'field-ref'; fieldKey: string; colSpan?: number }
  | FormLayoutNode;

export interface EntityFormViewSpec {
  id?: string;
  title?: string;
  layoutMode?: 'grid' | 'wizard' | 'tabs' | 'scrollspy' | 'accordion';
  layout: EntityFieldLayoutNode[];
}

export interface EntitySchema<TRecord = Record<string, unknown>> {
  entityId: string;
  title: string;
  fields: Record<string, FieldNode>;
  views: {
    create?: EntityFormViewSpec;
    edit?: EntityFormViewSpec;
    detail?: DetailSchema<TRecord>;
    quickDrawer?: DetailSchema<TRecord>;
  };
}

function resolveEntityLayoutNodes(
  nodes: readonly EntityFieldLayoutNode[],
  fields: Record<string, FieldNode>
): FormLayoutNode[] {
  const out: FormLayoutNode[] = [];
  for (const node of nodes) {
    if (node.kind === 'field-ref') {
      const def = fields[node.fieldKey];
      if (!def) continue;
      out.push({
        ...def,
        name: def.name || node.fieldKey,
        colSpan: node.colSpan ?? def.colSpan,
      });
    } else if (node.kind === 'section' || node.kind === 'grid' || node.kind === 'flex') {
      out.push({
        ...node,
        children: resolveEntityLayoutNodes(node.children as EntityFieldLayoutNode[], fields),
      });
    } else {
      out.push(node);
    }
  }
  return out;
}

/** Projects an EntitySchema create/edit view into a standalone FormSchema. */
export function compileEntityFormSchema<TRecord = Record<string, unknown>>(
  entity: EntitySchema<TRecord>,
  mode: 'create' | 'edit',
  initialValues?: Record<string, unknown>
): FormSchema {
  const view = entity.views[mode] ?? entity.views.edit ?? entity.views.create;
  if (!view) {
    return {
      id: `${entity.entityId}_${mode}`,
      title: entity.title,
      initialValues,
      layout: Object.values(entity.fields),
    };
  }
  return {
    id: view.id ?? `${entity.entityId}_${mode}`,
    title: view.title ?? entity.title,
    initialValues,
    layout: resolveEntityLayoutNodes(view.layout, entity.fields),
  };
}

/** Hydrates missing labels/formats in key-value-grid items from the canonical EntitySchema.fields catalog. */
export function compileEntityDetailSchema<TRecord = Record<string, unknown>>(
  entity: EntitySchema<TRecord>,
  viewKey: 'detail' | 'quickDrawer' = 'detail'
): DetailSchema<TRecord> {
  const view = entity.views[viewKey] ?? entity.views.detail ?? entity.views.quickDrawer;
  if (!view) {
    return {
      id: `${entity.entityId}_detail`,
      layout: 'single-column',
      hero: { titleField: Object.keys(entity.fields)[0] ?? 'id' },
      mainBlocks: [
        {
          id: 'auto-kv',
          kind: 'key-value-grid',
          title: entity.title,
          columns: 2,
          items: Object.entries(entity.fields).map(([key, f]) => ({
            key,
            label: f.label,
            format: f.type === 'currency' ? 'currency' : f.type === 'date' ? 'date' : 'text',
          })),
        },
      ],
    };
  }

  const enrichBlock = (b: DetailBlockSchema): DetailBlockSchema => {
    if (b.kind !== 'key-value-grid') return b;
    return {
      ...b,
      items: b.items.map((it) => {
        const def = entity.fields[it.key];
        return {
          ...it,
          label: it.label ?? def?.label ?? it.key,
          format:
            it.format ??
            (def?.type === 'currency'
              ? 'currency'
              : def?.type === 'datetime'
                ? 'datetime'
                : def?.type === 'date'
                  ? 'date'
                  : def?.masking
                    ? 'masked'
                    : 'text'),
        };
      }),
    };
  };

  return {
    ...view,
    mainBlocks: view.mainBlocks?.map(enrichBlock),
    railBlocks: view.railBlocks?.map(enrichBlock),
    tabs: view.tabs?.map((t) => ({ ...t, blocks: t.blocks.map(enrichBlock) })),
  };
}
