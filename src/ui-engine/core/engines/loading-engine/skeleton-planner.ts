import type { FieldType, FormLayoutNode, FormSchema } from '../../schemas/form.schema';
import type { TableSchema } from '../../schemas/table.schema';

export interface SkeletonShapeItem {
  id: string;
  kind: 'input' | 'textarea' | 'toggle' | 'dropzone' | 'cards' | 'text-line' | 'heading' | 'table-row' | 'calendar-grid';
  colSpan?: number;
  heightPx: number;
  labelWidthPct?: number;
}

function fieldTypeToSkeleton(type: FieldType): Pick<SkeletonShapeItem, 'kind' | 'heightPx'> {
  switch (type) {
    case 'textarea':
    case 'code':
    case 'signature':
      return { kind: 'textarea', heightPx: 96 };
    case 'file':
      return { kind: 'dropzone', heightPx: 112 };
    case 'checkbox':
    case 'switch':
      return { kind: 'toggle', heightPx: 24 };
    case 'radio-group':
      return { kind: 'cards', heightPx: 68 };
    default:
      return { kind: 'input', heightPx: 38 };
  }
}

export function planFormSkeleton(schema: FormSchema): SkeletonShapeItem[] {
  const items: SkeletonShapeItem[] = [];
  let seq = 0;

  const walk = (nodes: FormLayoutNode[]) => {
    for (const node of nodes) {
      if (node.kind === 'field') {
        const shape = fieldTypeToSkeleton(node.type);
        items.push({
          id: `sk_${++seq}`,
          kind: shape.kind,
          heightPx: shape.heightPx,
          colSpan: node.colSpan ?? 12,
          labelWidthPct: Math.min(75, Math.max(25, node.label.length * 3)),
        });
      } else if (node.kind === 'grid' || node.kind === 'flex' || node.kind === 'section') {
        if (node.kind === 'section') {
          items.push({ id: `sk_h_${++seq}`, kind: 'heading', heightPx: 22, colSpan: 12 });
        }
        walk(node.children);
      } else if (node.kind === 'split') {
        walk(node.primary);
        walk(node.secondary);
      } else if (node.kind === 'tabs' && node.tabs[0]) {
        walk(node.tabs[0].children);
      } else if (node.kind === 'accordion' && node.panels[0]) {
        walk(node.panels[0].children);
      } else if (node.kind === 'wizard' && node.steps[0]) {
        walk(node.steps[0].children);
      }
    }
  };

  walk(schema.layout);
  return items;
}

export function planTableSkeleton(table: TableSchema, visibleColumnIds?: string[], rows = 6): {
  columnCount: number;
  rows: number;
} {
  const cols = visibleColumnIds?.length ?? table.columns.filter((c) => c.defaultVisible !== false).length;
  return { columnCount: Math.max(1, cols), rows };
}
