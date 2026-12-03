/**
 * Pure-TS TableForm Core Engine:
 * Exact BigInt minor-unit math, _rowId envelopes, sparse deltas, composite uniqueness,
 * accounting balance/allocation checks, TSV Excel interop & positional error mapping.
 * Zero React/DOM imports.
 */

export interface TableFormRowEnvelope<
  T extends Record<string, unknown> = Record<string, unknown>,
> {
  _rowId: string;
  _status: 'synced' | 'new' | 'modified';
  data: T;
}

export interface SparseTableDelta<
  T extends Record<string, unknown> = Record<string, unknown>,
> {
  created: T[];
  updated: Array<{ id: unknown; patch: Partial<T> }>;
  deleted: unknown[];
  order: unknown[];
}

export interface CompositeDuplicateIssue {
  keyFields: string[];
  rowIds: string[];
  signature: string;
}

export interface BalanceCheckResult {
  leftTotal: string;
  rightTotal: string;
  difference: string;
  isBalanced: boolean;
}

export interface TargetSumResult {
  currentTotal: string;
  targetTotal: string;
  remaining: string;
  isExact: boolean;
}

let rowSeq = 0;
export function createStableRowId(prefix = 'row'): string {
  rowSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${rowSeq.toString(36)}`;
}

/** Converts a decimal string ("1250.50") to exact integer minor units (BigInt) with zero float drift. */
export function decimalToMinorUnits(raw: string, precision = 2): bigint {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned || cleaned === '-') return 0n;
  const neg = cleaned.startsWith('-');
  const unsigned = neg ? cleaned.slice(1) : cleaned;
  const [intPartRaw, fracPartRaw = ''] = unsigned.split('.');
  const intDigits = intPartRaw.replace(/\D/g, '') || '0';
  const fracDigits = fracPartRaw.replace(/\D/g, '');
  const padded = (fracDigits + '0'.repeat(precision)).slice(0, precision);
  const scale = 10n ** BigInt(precision);
  const minor = BigInt(intDigits) * scale + BigInt(padded || '0');
  return neg ? -minor : minor;
}

/** Converts integer minor units back into a fixed-precision decimal string. */
export function minorUnitsToDecimal(minor: bigint, precision = 2): string {
  const neg = minor < 0n;
  const abs = neg ? -minor : minor;
  if (precision === 0) return `${neg ? '-' : ''}${abs.toString()}`;
  const scale = 10n ** BigInt(precision);
  const whole = abs / scale;
  const frac = (abs % scale).toString().padStart(precision, '0');
  return `${neg ? '-' : ''}${whole.toString()}.${frac}`;
}

/** Computes minimal created / updated / deleted / order delta against initial server snapshot */
export function computeSparseTableDelta<T extends Record<string, unknown>>(
  initialRows: readonly T[],
  currentEnvelopes: readonly TableFormRowEnvelope<T>[],
  rowKey = 'id'
): SparseTableDelta<T> {
  const initialById = new Map<unknown, T>();
  for (const row of initialRows) {
    const id = row[rowKey];
    if (id !== undefined && id !== null) initialById.set(id, row);
  }

  const created: T[] = [];
  const updated: Array<{ id: unknown; patch: Partial<T> }> = [];
  const seenIds = new Set<unknown>();
  const order: unknown[] = [];

  for (const env of currentEnvelopes) {
    const id = env.data[rowKey];
    order.push(id ?? env._rowId);

    if (id === undefined || id === null || !initialById.has(id)) {
      created.push(env.data);
      continue;
    }

    seenIds.add(id);
    const baseline = initialById.get(id)!;
    const patch: Partial<T> = {};
    let dirty = false;

    const allKeys = new Set([...Object.keys(baseline), ...Object.keys(env.data)]);
    for (const k of allKeys) {
      if (k === '_rowId') continue;
      if (!Object.is(baseline[k], env.data[k])) {
        (patch as Record<string, unknown>)[k] = env.data[k];
        dirty = true;
      }
    }
    if (dirty) updated.push({ id, patch });
  }

  const deleted: unknown[] = [];
  for (const id of initialById.keys()) {
    if (!seenIds.has(id)) deleted.push(id);
  }

  return { created, updated, deleted, order };
}

/** Detects duplicate composite keys (e.g. ['itemId', 'batchNo']) across active rows */
export function findCompositeDuplicates<T extends Record<string, unknown>>(
  rows: readonly TableFormRowEnvelope<T>[],
  uniqueConstraints: readonly string[][]
): CompositeDuplicateIssue[] {
  const issues: CompositeDuplicateIssue[] = [];

  for (const keyFields of uniqueConstraints) {
    const bucket = new Map<string, string[]>();
    for (const row of rows) {
      const parts = keyFields.map((f) => row.data[f]);
      if (parts.some((v) => v === undefined || v === null || v === '')) continue;
      const sig = JSON.stringify(parts);
      const list = bucket.get(sig) ?? [];
      list.push(row._rowId);
      bucket.set(sig, list);
    }

    for (const [signature, rowIds] of bucket.entries()) {
      if (rowIds.length > 1) {
        issues.push({ keyFields, rowIds, signature });
      }
    }
  }

  return issues;
}

/** Exact BigInt double-entry balance check (e.g. SUM(debit) === SUM(credit)) with zero float drift */
export function evaluateColumnBalance<T extends Record<string, unknown>>(
  rows: readonly TableFormRowEnvelope<T>[],
  leftField: string,
  rightField: string,
  precision = 2
): BalanceCheckResult {
  let leftMinor = 0n;
  let rightMinor = 0n;

  for (const row of rows) {
    const lRaw = row.data[leftField];
    const rRaw = row.data[rightField];
    if (lRaw !== undefined && lRaw !== null && lRaw !== '') {
      leftMinor += decimalToMinorUnits(String(lRaw), precision);
    }
    if (rRaw !== undefined && rRaw !== null && rRaw !== '') {
      rightMinor += decimalToMinorUnits(String(rRaw), precision);
    }
  }

  const diffMinor = leftMinor - rightMinor;
  return {
    leftTotal: minorUnitsToDecimal(leftMinor, precision),
    rightTotal: minorUnitsToDecimal(rightMinor, precision),
    difference: minorUnitsToDecimal(diffMinor < 0n ? -diffMinor : diffMinor, precision),
    isBalanced: diffMinor === 0n,
  };
}

/** Exact BigInt target-sum check (e.g. 100% cost-center split or payment allocation) */
export function evaluateTargetSum<T extends Record<string, unknown>>(
  rows: readonly TableFormRowEnvelope<T>[],
  field: string,
  target: number | string,
  precision = 2
): TargetSumResult {
  let totalMinor = 0n;
  for (const row of rows) {
    const raw = row.data[field];
    if (raw !== undefined && raw !== null && raw !== '') {
      totalMinor += decimalToMinorUnits(String(raw), precision);
    }
  }
  const targetMinor = decimalToMinorUnits(String(target), precision);
  const remMinor = targetMinor - totalMinor;
  return {
    currentTotal: minorUnitsToDecimal(totalMinor, precision),
    targetTotal: minorUnitsToDecimal(targetMinor, precision),
    remaining: minorUnitsToDecimal(remMinor, precision),
    isExact: remMinor === 0n,
  };
}

export function computeColumnAggregate(
  rows: ReadonlyArray<Record<string, unknown>>,
  field: string,
  kind: 'sum' | 'avg' | 'min' | 'max' | 'count',
  precision = 2
): string {
  if (kind === 'count') {
    return String(rows.length);
  }
  let sum = 0n;
  let min: bigint | null = null;
  let max: bigint | null = null;
  let validCount = 0;

  for (const row of rows) {
    const raw = row[field];
    if (raw === undefined || raw === null || raw === '') continue;
    const val = decimalToMinorUnits(String(raw), precision);
    sum += val;
    if (min === null || val < min) min = val;
    if (max === null || val > max) max = val;
    validCount += 1;
  }

  if (kind === 'sum') return minorUnitsToDecimal(sum, precision);
  if (kind === 'min') return minorUnitsToDecimal(min ?? 0n, precision);
  if (kind === 'max') return minorUnitsToDecimal(max ?? 0n, precision);
  // avg
  if (validCount === 0) return minorUnitsToDecimal(0n, precision);
  return minorUnitsToDecimal(sum / BigInt(validCount), precision);
}

/** Parses rectangular Excel / Google Sheets TSV clipboard text into a 2D cell matrix */
export function parseSpreadsheetClipboard(tsv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const input = tsv.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (char === '"') {
      if (quoted && input[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && char === '\t') {
      row.push(cell);
      cell = '';
    } else if (!quoted && char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export function exportSpreadsheetClipboard(
  rows: ReadonlyArray<Record<string, unknown>>,
  columnKeys: readonly string[]
): string {
  return rows
    .map((r) =>
      columnKeys
        .map((k) => {
          const val = r[k];
          if (val === null || val === undefined) return '';
          const text = String(val);
          return /[\t\r\n"]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join('\t')
    )
    .join('\n');
}

/** Produces a paste-ready TSV template with stable column identifiers as headers. */
export function exportSpreadsheetTemplate(
  columns: ReadonlyArray<{ name: string; defaultValue?: unknown }>,
  exampleRows: ReadonlyArray<Record<string, unknown>> = []
): string {
  const keys = columns.map((column) => column.name);
  const defaults = Object.fromEntries(columns.map((column) => [column.name, column.defaultValue ?? '']));
  return [keys.join('\t'), exportSpreadsheetClipboard(exampleRows.length ? exampleRows : [defaults], keys)].join('\n');
}

/** Maps a positional backend array error path (e.g. "items[4].tax_rate") to stable _rowId */
export function mapPositionalBePathToRowId(
  bePath: string,
  tableFieldName: string,
  submittedRowIdByIndex: readonly string[]
): string | null {
  const re = new RegExp(`^${tableFieldName}(?:\\[(\\d+)\\]|\\.(\\d+))\\.(.+)$`);
  const match = re.exec(bePath);
  if (!match) return null;
  const idx = Number(match[1] ?? match[2]);
  const fieldSubPath = match[3];
  const rowId = submittedRowIdByIndex[idx];
  return rowId ? `${tableFieldName}.${rowId}.${fieldSubPath}` : null;
}
