export type IssueSource =
  | 'fe-sync'
  | 'fe-async'
  | 'fe-cross'
  | 'be-field'
  | 'be-form'
  | 'be-conflict'
  | 'system';

export type IssueSeverity = 'error' | 'warning' | 'info';

export interface FormIssue {
  id: string;
  path: string;
  source: IssueSource;
  severity: IssueSeverity;
  code: string;
  message: string;
  params?: Record<string, string | number>;
  clearOnDepsChange?: string[];
  quickFix?: {
    label: string;
    applyValue?: unknown;
    actionId?: string;
  };
  traceId?: string;
  rawPath?: string;
}

const EMPTY_ISSUES: FormIssue[] = [];

/**
 * Multi-lane external issue store with path and subtree prefix selectors.
 * Guarantees FE validation passes never clobber pinned BE field errors.
 */
export class IssueStore {
  private issues: FormIssue[] = [];
  private listeners = new Set<() => void>();
  private pathListeners = new Map<string, Set<() => void>>();
  private byPathCache = new Map<string, FormIssue[]>();

  getAll = (): FormIssue[] => this.issues;

  getByPath = (path: string): FormIssue[] => {
    return this.byPathCache.get(path) ?? EMPTY_ISSUES;
  };

  getSubtreeErrorCount = (prefixOrPaths: string | string[]): number => {
    const prefixes = Array.isArray(prefixOrPaths) ? prefixOrPaths : [prefixOrPaths];
    let count = 0;
    for (const issue of this.issues) {
      if (issue.severity !== 'error') continue;
      if (
        prefixes.some(
          (p) => issue.path === p || issue.path.startsWith(`${p}.`) || issue.path.startsWith(`${p}[`)
        )
      ) {
        count++;
      }
    }
    return count;
  };

  hasBlockingErrors(): boolean {
    return this.issues.some((i) => i.severity === 'error');
  }

  hasWarnings(): boolean {
    return this.issues.some((i) => i.severity === 'warning');
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  subscribePath = (path: string, listener: () => void): (() => void) => {
    let set = this.pathListeners.get(path);
    if (!set) {
      set = new Set();
      this.pathListeners.set(path, set);
    }
    set.add(listener);
    return () => {
      set!.delete(listener);
      if (set!.size === 0) this.pathListeners.delete(path);
    };
  };

  /**
   * Replaces issues belonging to specified sources (e.g. 'fe-sync' | 'fe-cross'),
   * preserving issues in all other lanes (such as 'be-field').
   */
  replaceBySources(sources: IssueSource[], nextIssues: FormIssue[]) {
    const sourceSet = new Set(sources);
    const affectedPaths = new Set<string>();
    for (const i of this.issues) {
      if (sourceSet.has(i.source)) affectedPaths.add(i.path);
    }
    for (const i of nextIssues) {
      affectedPaths.add(i.path);
    }

    const preserved = this.issues.filter((i) => !sourceSet.has(i.source));
    this.issues = [...preserved, ...nextIssues];
    this.rebuildCacheAndEmit(affectedPaths);
  }

  replacePathForSources(path: string, sources: IssueSource[], nextIssues: FormIssue[]) {
    const sourceSet = new Set(sources);
    const preserved = this.issues.filter((i) => !(i.path === path && sourceSet.has(i.source)));
    this.issues = [...preserved, ...nextIssues];
    this.rebuildCacheAndEmit(new Set([path]));
  }

  addBackendIssues(beIssues: FormIssue[]) {
    const affected = new Set<string>();
    for (const i of beIssues) affected.add(i.path);
    const preserved = this.issues.filter(
      (i) => i.source !== 'be-field' && i.source !== 'be-form' && i.source !== 'be-conflict' && i.source !== 'system'
    );
    this.issues = [...preserved, ...beIssues];
    this.rebuildCacheAndEmit(affected);
  }

  /**
   * Clears BE errors tied to an edited path or any clearOnDepsChange dependencies.
   */
  clearServerErrorsForEditedPath(editedPath: string) {
    const affected = new Set<string>();
    const next = this.issues.filter((issue) => {
      if (issue.source !== 'be-field' && issue.source !== 'be-form') return true;
      const directMatch = issue.path === editedPath;
      const depMatch = issue.clearOnDepsChange?.some(
        (dep) => dep === editedPath || editedPath.startsWith(`${dep}.`)
      );
      if (directMatch || depMatch) {
        affected.add(issue.path);
        return false;
      }
      return true;
    });

    if (next.length !== this.issues.length) {
      this.issues = next;
      this.rebuildCacheAndEmit(affected);
    }
  }

  clearAll() {
    if (this.issues.length === 0) return;
    const affected = new Set(this.issues.map((i) => i.path));
    this.issues = [];
    this.rebuildCacheAndEmit(affected);
  }

  private rebuildCacheAndEmit(affectedPaths: Set<string>) {
    const nextCache = new Map<string, FormIssue[]>();
    for (const issue of this.issues) {
      const list = nextCache.get(issue.path);
      if (list) list.push(issue);
      else nextCache.set(issue.path, [issue]);
    }
    this.byPathCache = nextCache;

    for (const listener of this.listeners) {
      listener();
    }
    for (const path of affectedPaths) {
      const set = this.pathListeners.get(path);
      if (set) {
        for (const listener of set) listener();
      }
    }
  }
}
