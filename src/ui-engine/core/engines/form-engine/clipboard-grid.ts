import type { FieldNode } from '../../schemas/form.schema';

/**
 * Parses clipboard TSV/CSV matrices pasted directly from Excel or Google Sheets
 * into typed row payloads aligned to EditableGridForm columns.
 */
export function parseClipboardGrid(
  rawText: string,
  targetColumns: FieldNode[]
): Array<Record<string, unknown>> {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return [];
  const delimiter = lines[0].includes('\t') ? '\t' : ',';

  return lines.map((line) => {
    const cells = line.split(delimiter).map((c) => c.trim());
    const rowObj: Record<string, unknown> = {};
    targetColumns.forEach((col, idx) => {
      if (idx >= cells.length) return;
      const raw = cells[idx];
      if (col.type === 'number' || col.type === 'currency' || col.type === 'slider') {
        const cleaned = Number(raw.replace(/[^0-9.-]/g, ''));
        rowObj[col.name] = Number.isFinite(cleaned) ? cleaned : 0;
      } else if (col.type === 'checkbox' || col.type === 'switch') {
        rowObj[col.name] = raw.toLowerCase() === 'true' || raw === '1' || raw.toLowerCase() === 'yes';
      } else {
        rowObj[col.name] = raw;
      }
    });
    return rowObj;
  });
}
