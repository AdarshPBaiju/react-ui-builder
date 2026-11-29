import type { SelectOption } from '../../schemas/form.schema';

/**
 * Resolves off-page selected IDs (e.g. a record on page 35 of a BE list)
 * and safely preserves deleted/archived values with an `archived` marker.
 */
export async function hydrateMissingSelectedOptions(
  selectedValues: Array<string | number>,
  loadedOptions: SelectOption[],
  resolveByIds?: (ids: Array<string | number>) => Promise<SelectOption[]>
): Promise<Map<string | number, SelectOption>> {
  const map = new Map<string | number, SelectOption>();
  for (const opt of loadedOptions) {
    if (opt.value !== null && typeof opt.value !== 'boolean') {
      map.set(opt.value, opt);
    }
  }

  const missing = selectedValues.filter((v) => !map.has(v));
  if (missing.length === 0) return map;

  if (resolveByIds) {
    try {
      const resolved = await resolveByIds(missing);
      for (const opt of resolved) {
        if (opt.value !== null && typeof opt.value !== 'boolean') {
          map.set(opt.value, opt);
        }
      }
    } catch {
      // Fall back to safe placeholder preservation below
    }
  }

  // Preserve any still-unmatched value as an archived fallback so edits never wipe data silently
  for (const val of missing) {
    if (!map.has(val)) {
      map.set(val, {
        label: String(val),
        value: val,
        archived: true,
        badge: 'Archived',
      });
    }
  }

  return map;
}
