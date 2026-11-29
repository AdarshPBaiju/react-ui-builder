import type { TreeChildrenLoader, TreeOptionNode } from '../../schemas/form.schema';

export interface FlatTreeNode {
  node: TreeOptionNode;
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
  checkedState: 'checked' | 'indeterminate' | 'unchecked';
}

function buildParentIndex(
  nodes: TreeOptionNode[],
  parentId: string | null = null,
  parentMap = new Map<string, string | null>(),
  nodeMap = new Map<string, TreeOptionNode>()
) {
  for (const n of nodes) {
    nodeMap.set(n.id, n);
    parentMap.set(n.id, parentId);
    if (n.children && n.children.length > 0) {
      buildParentIndex(n.children, n.id, parentMap, nodeMap);
    }
  }
  return { parentMap, nodeMap };
}

function collectDescendantIds(node: TreeOptionNode, out: string[] = []): string[] {
  if (!node.children) return out;
  for (const child of node.children) {
    out.push(child.id);
    collectDescendantIds(child, out);
  }
  return out;
}

/**
 * Pure-TS tree engine supporting flat-tree virtualization, tri-state cascade,
 * ancestor-preserving search, and lazy BE branch expansion.
 */
export class TreeEngine {
  private nodes: TreeOptionNode[] = [];
  private expandedIds = new Set<string>();
  private loadingBranchIds = new Set<string>();
  private parentMap = new Map<string, string | null>();
  private nodeMap = new Map<string, TreeOptionNode>();

  constructor(
    initialNodes: TreeOptionNode[] = [],
    private cascadeMode: 'independent' | 'cascade-down' | 'cascade-both' | 'leaf-only' = 'cascade-both'
  ) {
    this.setNodes(initialNodes);
  }

  setNodes(nodes: TreeOptionNode[]) {
    this.nodes = nodes;
    const idx = buildParentIndex(nodes);
    this.parentMap = idx.parentMap;
    this.nodeMap = idx.nodeMap;
  }

  getNode(id: string): TreeOptionNode | undefined {
    return this.nodeMap.get(id);
  }

  isExpanded(id: string): boolean {
    return this.expandedIds.has(id);
  }

  isBranchLoading(id: string): boolean {
    return this.loadingBranchIds.has(id);
  }

  async toggleExpand(id: string, loader?: TreeChildrenLoader, signal?: AbortSignal): Promise<void> {
    if (this.expandedIds.has(id)) {
      this.expandedIds.delete(id);
      return;
    }
    this.expandedIds.add(id);
    const node = this.nodeMap.get(id);
    if (node && node.hasChildren && (!node.children || node.children.length === 0) && loader) {
      this.loadingBranchIds.add(id);
      try {
        const controller = new AbortController();
        const children = await loader(id, signal ?? controller.signal);
        node.children = children;
        this.setNodes(this.nodes);
      } finally {
        this.loadingBranchIds.delete(id);
      }
    }
  }

  toggleSelection(id: string, currentSelected: string[]): string[] {
    const node = this.nodeMap.get(id);
    if (!node) return currentSelected;
    if (this.cascadeMode === 'leaf-only' && (node.children?.length || node.hasChildren)) {
      return currentSelected;
    }

    const set = new Set(currentSelected);
    const currentlySelected = set.has(id);

    if (this.cascadeMode === 'independent' || this.cascadeMode === 'leaf-only') {
      if (currentlySelected) set.delete(id);
      else set.add(id);
      return [...set];
    }

    const descendants = collectDescendantIds(node);
    if (currentlySelected) {
      set.delete(id);
      descendants.forEach((d) => set.delete(d));
    } else {
      set.add(id);
      descendants.forEach((d) => set.add(d));
    }

    if (this.cascadeMode === 'cascade-both') {
      let parentId = this.parentMap.get(id) ?? null;
      while (parentId) {
        const parentNode = this.nodeMap.get(parentId);
        if (!parentNode?.children?.length) break;
        const allChildrenSelected = parentNode.children.every((c) => set.has(c.id));
        if (allChildrenSelected) set.add(parentId);
        else set.delete(parentId);
        parentId = this.parentMap.get(parentId) ?? null;
      }
    }

    return [...set];
  }

  getCheckedState(node: TreeOptionNode, selectedSet: Set<string>): 'checked' | 'indeterminate' | 'unchecked' {
    if (selectedSet.has(node.id)) return 'checked';
    if (!node.children?.length || this.cascadeMode === 'independent' || this.cascadeMode === 'leaf-only') {
      return 'unchecked';
    }
    const descendants = collectDescendantIds(node);
    const selectedCount = descendants.filter((d) => selectedSet.has(d)).length;
    if (selectedCount === 0) return 'unchecked';
    if (selectedCount === descendants.length) return 'checked';
    return 'indeterminate';
  }

  /**
   * Produces a flattened list preserving ancestors around matching search nodes.
   */
  flatten(selectedIds: string[], searchQuery = ''): FlatTreeNode[] {
    const selectedSet = new Set(selectedIds);
    const q = searchQuery.trim().toLowerCase();
    const out: FlatTreeNode[] = [];

    const matchesOrHasMatchingChild = (node: TreeOptionNode): boolean => {
      if (!q) return true;
      const selfHit =
        node.label.toLowerCase().includes(q) ||
        (node.code?.toLowerCase().includes(q) ?? false);
      if (selfHit) return true;
      return Boolean(node.children?.some((c) => matchesOrHasMatchingChild(c)));
    };

    const walk = (list: TreeOptionNode[], depth: number) => {
      for (const node of list) {
        if (!matchesOrHasMatchingChild(node)) continue;
        const hasChildren = Boolean((node.children && node.children.length > 0) || node.hasChildren);
        const expanded = q ? hasChildren : this.expandedIds.has(node.id);
        out.push({
          node,
          depth,
          hasChildren,
          expanded,
          checkedState: this.getCheckedState(node, selectedSet),
        });
        if (expanded && node.children?.length) {
          walk(node.children, depth + 1);
        }
      }
    };

    walk(this.nodes, 0);
    return out;
  }
}
