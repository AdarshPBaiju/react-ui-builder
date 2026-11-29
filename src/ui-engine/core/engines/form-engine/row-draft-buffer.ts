import type { IssueStore } from '../validation-engine/issue-store';

export interface StagedRowSession {
  repeaterName: string;
  rowId: string;
  originalRow: Record<string, unknown>;
  draftRow: Record<string, unknown>;
  dirty: boolean;
}

/**
 * Pure-TS staged draft buffer for EditableGridForm / table-mode repeater RowDetailOverlay.
 * Enables safe Cancel discard, isolated dirty checks, single Undo snapshot commits,
 * and per-_rowId off-grid error counting.
 */
export class RowDraftBuffer {
  private session: StagedRowSession | null = null;

  open(repeaterName: string, row: Record<string, unknown>): StagedRowSession {
    const rowId = String(row._rowId ?? '');
    const cloned = structuredClone(row);
    this.session = {
      repeaterName,
      rowId,
      originalRow: structuredClone(row),
      draftRow: cloned,
      dirty: false,
    };
    return this.session;
  }

  getActive(): StagedRowSession | null {
    return this.session;
  }

  updateField(fieldName: string, value: unknown): StagedRowSession | null {
    if (!this.session) return null;
    this.session = {
      ...this.session,
      draftRow: { ...this.session.draftRow, [fieldName]: value },
      dirty: true,
    };
    return this.session;
  }

  commit(): Record<string, unknown> | null {
    if (!this.session) return null;
    const committed = this.session.draftRow;
    this.session = null;
    return committed;
  }

  discard() {
    this.session = null;
  }
}

/**
 * Counts errors inside a repeater row that are NOT currently rendered inline in the grid.
 */
export function getOffGridRowErrors(
  issueStore: IssueStore,
  repeaterName: string,
  rowId: string,
  visibleInlineFieldNames: Set<string>
): { count: number; fieldLabels: string[]; firstPath: string | null } {
  const prefix = `${repeaterName}.${rowId}.`;
  const all = issueStore.getAll();
  const fieldLabels: string[] = [];
  let firstPath: string | null = null;

  for (const issue of all) {
    if (issue.severity !== 'error') continue;
    if (issue.path.startsWith(prefix)) {
      const subPath = issue.path.slice(prefix.length);
      const topField = subPath.split('.')[0];
      if (!visibleInlineFieldNames.has(topField)) {
        if (!firstPath) firstPath = issue.path;
        fieldLabels.push(subPath);
      }
    }
  }

  return { count: fieldLabels.length, fieldLabels, firstPath };
}
