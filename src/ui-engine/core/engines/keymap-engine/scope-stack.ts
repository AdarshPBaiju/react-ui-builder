export type KeymapScope =
  | 'global'
  | 'shell'
  | 'page'
  | 'form'
  | 'table'
  | 'editable-grid'
  | 'calendar'
  | 'tree'
  | 'flow'
  | 'doc-viewer'
  | 'overlay'
  | 'command-palette';

const SCOPE_PRIORITY: Record<KeymapScope, number> = {
  global: 1,
  shell: 2,
  page: 3,
  form: 4,
  table: 4,
  'editable-grid': 5,
  calendar: 4,
  tree: 4,
  flow: 4,
  'doc-viewer': 6,
  overlay: 7,
  'command-palette': 8,
};

export function isInputElement(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function isBypassedElement(target: EventTarget | null, bypassSelectors: string[]): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  return bypassSelectors.some((sel) => Boolean(target.closest(sel)));
}

export class ScopeStack {
  private activeScopes = new Set<KeymapScope>(['global']);

  push(scope: KeymapScope) {
    this.activeScopes.add(scope);
  }

  pop(scope: KeymapScope) {
    if (scope !== 'global') this.activeScopes.delete(scope);
  }

  hasOverlayTrap(): boolean {
    return this.activeScopes.has('overlay') || this.activeScopes.has('command-palette');
  }

  isScopeActive(scope: KeymapScope): boolean {
    if (this.activeScopes.has('command-palette')) {
      return scope === 'command-palette' || scope === 'global';
    }
    if (this.activeScopes.has('overlay')) {
      return scope === 'overlay' || scope === 'doc-viewer' || scope === 'global';
    }
    return this.activeScopes.has(scope);
  }

  sortPriority(a: KeymapScope, b: KeymapScope): number {
    return (SCOPE_PRIORITY[b] ?? 0) - (SCOPE_PRIORITY[a] ?? 0);
  }
}
