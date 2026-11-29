import type { PermissionContext } from '../../schemas/expression.types';
import type {
  TreeListSchema,
  TreeNodeActionSchema,
  TreeNodeIconConfig,
  TreeNodeItem,
} from '../../schemas/tree-list.schema';
import { evaluatePermission } from '../rule-engine/permissions';

export interface ResolvedNodeIcon {
  iconKey: string;
  color?: string;
}

export interface ResolvedNodeAction<TData = Record<string, unknown>> {
  action: TreeNodeActionSchema<TData>;
  disabled: boolean;
  disabledReason?: string;
}

export function isNodeExpandable<TData>(
  node: TreeNodeItem<TData>,
  schema: TreeListSchema<TData>
): boolean {
  if (node.expandable !== undefined) return node.expandable;
  const typeDef = schema.nodeTypes[node.nodeType];
  if (typeDef !== undefined) return typeDef.expandable;
  return Boolean(node.hasChildren || (node.children && node.children.length > 0));
}

function pickFromConfig(
  cfg: string | TreeNodeIconConfig | undefined,
  state: { expanded: boolean; empty: boolean; locked: boolean }
): ResolvedNodeIcon | null {
  if (!cfg) return null;
  if (typeof cfg === 'string') return { iconKey: cfg };
  if (state.locked && cfg.locked) return { iconKey: cfg.locked, color: cfg.color };
  if (state.expanded && cfg.expanded) return { iconKey: cfg.expanded, color: cfg.color };
  if (state.empty && cfg.empty) return { iconKey: cfg.empty, color: cfg.color };
  return { iconKey: cfg.default, color: cfg.color };
}

/**
 * Deterministic 4-level icon resolution cascade:
 * Node Override / Custom Resolver > nodeTypes[type] Registry > Expandable/Leaf Default > Fallback.
 */
export function resolveTreeNodeIcon<TData>(
  node: TreeNodeItem<TData>,
  schema: TreeListSchema<TData>,
  state: { expanded: boolean; loading: boolean; selected: boolean }
): ResolvedNodeIcon {
  if (schema.iconResolver) {
    const custom = schema.iconResolver(node, state);
    if (custom) return { iconKey: custom };
  }

  const expandable = isNodeExpandable(node, schema);
  const empty = expandable && !node.hasChildren && (node.children?.length ?? 0) === 0;
  const locked = Boolean(node.locked);

  const nodeOverride = pickFromConfig(node.icon, {
    expanded: state.expanded,
    empty,
    locked,
  });
  if (nodeOverride) return nodeOverride;

  const typeCfg = schema.nodeTypes[node.nodeType];
  const typeResolved = pickFromConfig(typeCfg?.icons, {
    expanded: state.expanded,
    empty,
    locked,
  });
  if (typeResolved) return typeResolved;

  if (expandable) {
    return { iconKey: state.expanded ? 'folder-open' : 'folder' };
  }
  return { iconKey: 'file' };
}

/** Filters & gates contextual actions per node (expandable vs leaf, nodeType, visibleWhen, permissions). */
export function evaluateTreeNodeActions<TData>(
  node: TreeNodeItem<TData>,
  schema: TreeListSchema<TData>,
  permCtx?: PermissionContext
): Array<ResolvedNodeAction<TData>> {
  const expandable = isNodeExpandable(node, schema);
  const out: Array<ResolvedNodeAction<TData>> = [];

  for (const act of schema.actions) {
    if (act.appliesTo && act.appliesTo.length > 0) {
      const matched = act.appliesTo.some(
        (rule) =>
          rule === node.nodeType ||
          (rule === 'expandable' && expandable) ||
          (rule === 'leaf' && !expandable)
      );
      if (!matched) continue;
    }

    if (act.permissions && permCtx) {
      const access = evaluatePermission(act.permissions, permCtx);
      if (access === 'hidden') continue;
    }

    if (act.visibleWhen && !act.visibleWhen(node, permCtx)) {
      continue;
    }

    const permReadOnly =
      act.permissions && permCtx
        ? evaluatePermission(act.permissions, permCtx) === 'readOnly'
        : false;
    const disabled = Boolean(
      permReadOnly || (act.disabledWhen && act.disabledWhen(node, permCtx))
    );

    out.push({
      action: act,
      disabled,
      disabledReason: disabled ? act.disabledReason : undefined,
    });
  }

  return out;
}
