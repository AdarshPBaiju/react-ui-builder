import type { PermissionContext, PermissionRule } from './expression.types';

export type TreeIconRef = string;

export interface TreeNodeIconConfig {
  default: TreeIconRef;
  expanded?: TreeIconRef;
  empty?: TreeIconRef;
  locked?: TreeIconRef;
  color?: string;
}

export interface TreeNodeItem<TData = Record<string, unknown>> {
  id: string;
  parentId?: string | null;
  label: string;
  nodeType: string;
  expandable?: boolean;
  hasChildren?: boolean;
  children?: Array<TreeNodeItem<TData>>;
  icon?: TreeIconRef | TreeNodeIconConfig;
  badge?: { text: string; tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' };
  disabled?: boolean;
  locked?: boolean;
  data?: TData;
}

export interface TreeNodeActionHelpers {
  expand: () => void;
  startRename: () => void;
  refresh: () => void;
}

export interface TreeNodeActionSchema<TData = Record<string, unknown>> {
  id: string;
  label: string;
  icon?: TreeIconRef;
  tone?: 'default' | 'primary' | 'danger';
  placement?: 'inline-hover' | 'menu' | 'both';
  appliesTo?: Array<'expandable' | 'leaf' | string>;
  permissions?: PermissionRule;
  visibleWhen?: (node: TreeNodeItem<TData>, ctx?: PermissionContext) => boolean;
  disabledWhen?: (node: TreeNodeItem<TData>, ctx?: PermissionContext) => boolean;
  disabledReason?: string;
  effect?: 'open-doc-viewer' | 'open-form-drawer' | 'rename' | 'custom';
  onAction: (node: TreeNodeItem<TData>, helpers: TreeNodeActionHelpers) => void | Promise<void>;
}

export interface TreeListColumnSchema<TData = Record<string, unknown>> {
  id: string;
  label: string;
  width?: number;
  align?: 'left' | 'right';
  accessor: (node: TreeNodeItem<TData>) => string | number;
}

export interface TreeListSchema<TData = Record<string, unknown>> {
  id: string;
  viewMode?: 'compact-tree' | 'drive-table';
  indentPx?: number;
  showIndentGuides?: boolean;
  nodeTypes: Record<
    string,
    {
      expandable: boolean;
      icons: TreeNodeIconConfig;
      allowDropInto?: boolean;
      allowRename?: boolean;
    }
  >;
  iconResolver?: (
    node: TreeNodeItem<TData>,
    state: { expanded: boolean; loading: boolean; selected: boolean }
  ) => TreeIconRef;
  columns?: Array<TreeListColumnSchema<TData>>;
  actions: Array<TreeNodeActionSchema<TData>>;
  loadChildren?: (node: TreeNodeItem<TData>, signal: AbortSignal) => Promise<Array<TreeNodeItem<TData>>>;
  allowMultiSelect?: boolean;
  allowDragDrop?: boolean;
  canDrop?: (source: TreeNodeItem<TData>, target: TreeNodeItem<TData>) => boolean;
  onMove?: (sourceIds: string[], targetParentId: string | null) => Promise<void> | void;
  onRename?: (node: TreeNodeItem<TData>, nextLabel: string) => Promise<void> | void;
  onLeafClick?: (node: TreeNodeItem<TData>) => void;
}
