import type { TreeListSchema, TreeNodeItem } from '../../schemas/tree-list.schema';
import { isNodeExpandable } from './icon-action-resolver';

export interface FlatTreeRow<TData = Record<string, unknown>> {
  id: string;
  parentId: string | null;
  depth: number;
  isExpandable: boolean;
  isExpanded: boolean;
  isLoading: boolean;
  loadError: string | null;
  node: TreeNodeItem<TData>;
}

export interface TreeListStoreSnapshot<TData = Record<string, unknown>> {
  roots: Array<TreeNodeItem<TData>>;
  visibleRows: Array<FlatTreeRow<TData>>;
  expandedIds: Set<string>;
  selectedIds: Set<string>;
  loadingIds: Set<string>;
  errorById: Record<string, string>;
  searchQuery: string;
  renamingId: string | null;
}

/**
 * Pure-TS Drive-Style Tree Store:
 * Flattens only expanded subtrees for 60 FPS virtualization, manages BE lazy loading,
 * search auto-expansion, multi-select, inline rename & cycle-safe drag/drop reparenting.
 */
export class TreeListStore<TData = Record<string, unknown>> {
  readonly schema: TreeListSchema<TData>;
  private snapshot: TreeListStoreSnapshot<TData>;
  private listeners = new Set<() => void>();
  private controllers = new Map<string, AbortController>();

  constructor(
    schema: TreeListSchema<TData>,
    initialRoots: Array<TreeNodeItem<TData>>,
    defaultExpandedIds: string[] = []
  ) {
    this.schema = schema;
    const expanded = new Set(defaultExpandedIds);
    const roots = structuredClone(initialRoots);
    this.snapshot = {
      roots,
      visibleRows: this.flattenVisible(roots, expanded, new Set(), {}, ''),
      expandedIds: expanded,
      selectedIds: new Set(),
      loadingIds: new Set(),
      errorById: {},
      searchQuery: '',
      renamingId: null,
    };
  }

  getSnapshot = (): TreeListStoreSnapshot<TData> => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private emit(patch: Partial<TreeListStoreSnapshot<TData>>): void {
    const nextBase = { ...this.snapshot, ...patch };
    nextBase.visibleRows = this.flattenVisible(
      nextBase.roots,
      nextBase.expandedIds,
      nextBase.loadingIds,
      nextBase.errorById,
      nextBase.searchQuery
    );
    this.snapshot = nextBase;
    this.listeners.forEach((fn) => fn());
  }

  private flattenVisible(
    roots: ReadonlyArray<TreeNodeItem<TData>>,
    expanded: ReadonlySet<string>,
    loading: ReadonlySet<string>,
    errors: Record<string, string>,
    query: string
  ): Array<FlatTreeRow<TData>> {
    const q = query.trim().toLowerCase();
    const matchCache = new Map<string, boolean>();

    const matchesOrDescendantMatches = (item: TreeNodeItem<TData>): boolean => {
      if (!q) return true;
      if (matchCache.has(item.id)) return matchCache.get(item.id)!;
      const selfHit = item.label.toLowerCase().includes(q);
      const childHit = (item.children ?? []).some(matchesOrDescendantMatches);
      const hit = selfHit || childHit;
      matchCache.set(item.id, hit);
      return hit;
    };

    const out: Array<FlatTreeRow<TData>> = [];
    const walk = (items: ReadonlyArray<TreeNodeItem<TData>>, depth: number, parentId: string | null) => {
      for (const item of items) {
        if (q && !matchesOrDescendantMatches(item)) continue;
        const expandable = isNodeExpandable(item, this.schema);
        const isExpanded = expandable && (expanded.has(item.id) || (Boolean(q) && (item.children?.length ?? 0) > 0));
        out.push({
          id: item.id,
          parentId,
          depth,
          isExpandable: expandable,
          isExpanded,
          isLoading: loading.has(item.id),
          loadError: errors[item.id] ?? null,
          node: item,
        });
        if (isExpanded && item.children && item.children.length > 0) {
          walk(item.children, depth + 1, item.id);
        }
      }
    };

    walk(roots, 0, null);
    return out;
  }

  private findNode(
    items: ReadonlyArray<TreeNodeItem<TData>>,
    id: string
  ): TreeNodeItem<TData> | null {
    for (const item of items) {
      if (item.id === id) return item;
      if (item.children) {
        const hit = this.findNode(item.children, id);
        if (hit) return hit;
      }
    }
    return null;
  }

  private replaceChildren(
    items: Array<TreeNodeItem<TData>>,
    targetId: string,
    children: Array<TreeNodeItem<TData>>
  ): Array<TreeNodeItem<TData>> {
    return items.map((item) => {
      if (item.id === targetId) {
        return { ...item, children, hasChildren: children.length > 0 };
      }
      if (item.children) {
        return { ...item, children: this.replaceChildren(item.children, targetId, children) };
      }
      return item;
    });
  }

  async toggleExpand(nodeId: string, forceExpand?: boolean): Promise<void> {
    const node = this.findNode(this.snapshot.roots, nodeId);
    if (!node || !isNodeExpandable(node, this.schema)) return;

    const currentlyExpanded = this.snapshot.expandedIds.has(nodeId);
    const shouldExpand = forceExpand ?? !currentlyExpanded;
    const nextExp = new Set(this.snapshot.expandedIds);

    if (!shouldExpand) {
      nextExp.delete(nodeId);
      this.controllers.get(nodeId)?.abort();
      this.emit({ expandedIds: nextExp });
      return;
    }

    nextExp.add(nodeId);
    const needsLazyLoad =
      node.hasChildren && (!node.children || node.children.length === 0) && this.schema.loadChildren;

    if (!needsLazyLoad) {
      this.emit({ expandedIds: nextExp });
      return;
    }

    this.controllers.get(nodeId)?.abort();
    const ctrl = new AbortController();
    this.controllers.set(nodeId, ctrl);

    const nextLoad = new Set(this.snapshot.loadingIds);
    nextLoad.add(nodeId);
    const nextErr = { ...this.snapshot.errorById };
    delete nextErr[nodeId];
    this.emit({ expandedIds: nextExp, loadingIds: nextLoad, errorById: nextErr });

    try {
      const loaded = await this.schema.loadChildren!(node, ctrl.signal);
      if (ctrl.signal.aborted) return;
      const doneLoad = new Set(this.snapshot.loadingIds);
      doneLoad.delete(nodeId);
      this.emit({
        roots: this.replaceChildren(this.snapshot.roots, nodeId, loaded),
        loadingIds: doneLoad,
      });
    } catch (err) {
      if (ctrl.signal.aborted) return;
      const doneLoad = new Set(this.snapshot.loadingIds);
      doneLoad.delete(nodeId);
      this.emit({
        loadingIds: doneLoad,
        errorById: {
          ...this.snapshot.errorById,
          [nodeId]: err instanceof Error ? err.message : 'Failed to load children',
        },
      });
    }
  }

  setSearchQuery(query: string): void {
    this.emit({ searchQuery: query });
  }

  selectNode(nodeId: string, multi = false): void {
    const next = new Set(multi && this.schema.allowMultiSelect ? this.snapshot.selectedIds : []);
    if (multi && next.has(nodeId)) next.delete(nodeId);
    else next.add(nodeId);
    this.emit({ selectedIds: next });
  }

  clearSelection(): void {
    this.emit({ selectedIds: new Set() });
  }

  startRename(nodeId: string | null): void {
    this.emit({ renamingId: nodeId });
  }

  commitRename(nodeId: string, nextLabel: string): void {
    const trimmed = nextLabel.trim();
    if (!trimmed) {
      this.emit({ renamingId: null });
      return;
    }
    const renameInTree = (items: Array<TreeNodeItem<TData>>): Array<TreeNodeItem<TData>> =>
      items.map((it) => ({
        ...it,
        label: it.id === nodeId ? trimmed : it.label,
        children: it.children ? renameInTree(it.children) : undefined,
      }));
    const targetNode = this.findNode(this.snapshot.roots, nodeId);
    const nextRoots = renameInTree(this.snapshot.roots);
    this.emit({ roots: nextRoots, renamingId: null });
    if (targetNode) {
      void this.schema.onRename?.(targetNode, trimmed);
    }
  }

  private containsDescendant(parent: TreeNodeItem<TData>, candidateId: string): boolean {
    if (parent.id === candidateId) return true;
    return (parent.children ?? []).some((c) => this.containsDescendant(c, candidateId));
  }

  moveNodes(sourceIds: string[], targetParentId: string | null): boolean {
    if (sourceIds.length === 0) return false;
    const targetNode = targetParentId ? this.findNode(this.snapshot.roots, targetParentId) : null;
    if (targetParentId && !targetNode) return false;

    for (const sid of sourceIds) {
      if (sid === targetParentId) return false;
      const srcNode = this.findNode(this.snapshot.roots, sid);
      if (!srcNode) continue;
      if (targetNode && this.containsDescendant(srcNode, targetNode.id)) return false;
      if (targetNode && this.schema.canDrop && !this.schema.canDrop(srcNode, targetNode)) {
        return false;
      }
    }

    const extracted: Array<TreeNodeItem<TData>> = [];
    const removeSet = new Set(sourceIds);

    const stripSources = (items: Array<TreeNodeItem<TData>>): Array<TreeNodeItem<TData>> => {
      const kept: Array<TreeNodeItem<TData>> = [];
      for (const item of items) {
        if (removeSet.has(item.id)) {
          extracted.push({ ...item, parentId: targetParentId });
        } else {
          kept.push({
            ...item,
            children: item.children ? stripSources(item.children) : undefined,
          });
        }
      }
      return kept;
    };

    const stripped = stripSources(this.snapshot.roots);
    let nextRoots: Array<TreeNodeItem<TData>>;
    if (!targetParentId) {
      nextRoots = [...stripped, ...extracted];
    } else {
      const insertInto = (items: Array<TreeNodeItem<TData>>): Array<TreeNodeItem<TData>> =>
        items.map((it) => {
          if (it.id === targetParentId) {
            return {
              ...it,
              hasChildren: true,
              children: [...(it.children ?? []), ...extracted],
            };
          }
          return {
            ...it,
            children: it.children ? insertInto(it.children) : undefined,
          };
        });
      nextRoots = insertInto(stripped);
    }

    const nextExp = new Set(this.snapshot.expandedIds);
    if (targetParentId) nextExp.add(targetParentId);
    this.emit({ roots: nextRoots, expandedIds: nextExp });
    void this.schema.onMove?.(sourceIds, targetParentId);
    return true;
  }
}
