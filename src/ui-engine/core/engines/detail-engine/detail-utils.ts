/**
 * Pure-TS Detail & Conflict Resolution Helpers (zero React/DOM imports).
 */

export interface RecordFieldDiff {
  field: string;
  label: string;
  before: unknown;
  after: unknown;
  changed: boolean;
}

export interface ConflictFieldResolution {
  field: string;
  label: string;
  yours: unknown;
  server: unknown;
  choice: 'yours' | 'server';
}

export function computeRecordFieldDiffs(
  beforeRecord: Record<string, unknown>,
  afterRecord: Record<string, unknown>,
  labels?: Record<string, string>
): RecordFieldDiff[] {
  const keys = Array.from(new Set([...Object.keys(beforeRecord), ...Object.keys(afterRecord)]));
  return keys.map((field) => {
    const before = beforeRecord[field];
    const after = afterRecord[field];
    return {
      field,
      label: labels?.[field] ?? field,
      before,
      after,
      changed: JSON.stringify(before) !== JSON.stringify(after),
    };
  });
}

export function buildConflictEntries(
  localDraft: Record<string, unknown>,
  serverRecord: Record<string, unknown>,
  labels?: Record<string, string>
): ConflictFieldResolution[] {
  const keys = Array.from(new Set([...Object.keys(localDraft), ...Object.keys(serverRecord)]));
  const conflicts: ConflictFieldResolution[] = [];
  for (const field of keys) {
    if (field.startsWith('_')) continue;
    if (JSON.stringify(localDraft[field]) !== JSON.stringify(serverRecord[field])) {
      conflicts.push({
        field,
        label: labels?.[field] ?? field,
        yours: localDraft[field],
        server: serverRecord[field],
        choice: 'yours',
      });
    }
  }
  return conflicts;
}

export function applyConflictResolutions(
  serverRecord: Record<string, unknown>,
  resolutions: readonly ConflictFieldResolution[]
): Record<string, unknown> {
  const merged = { ...serverRecord };
  for (const r of resolutions) {
    merged[r.field] = r.choice === 'yours' ? r.yours : r.server;
  }
  return merged;
}

export function formatDetailScalar(
  value: unknown,
  format: 'text' | 'currency' | 'date' | 'datetime' | 'badge' | 'masked' = 'text',
  emptyValue = '—',
  revealed = false
): string {
  if (value === undefined || value === null || value === '') return emptyValue;
  if (format === 'masked' && !revealed) {
    const str = String(value);
    if (str.length <= 4) return '••••';
    return `${'•'.repeat(Math.min(8, str.length - 4))}${str.slice(-4)}`;
  }
  if (format === 'currency') {
    const num = Number(value);
    if (Number.isFinite(num)) {
      return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
  }
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}
