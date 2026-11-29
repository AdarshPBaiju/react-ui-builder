import type { RuleContext } from '../../schemas/expression.types';
import type { SelectOption } from '../../schemas/form.schema';
import { evaluateCondition } from '../rule-engine/expression';
import { evaluatePermission } from '../rule-engine/permissions';

export function foldDiacritics(input: string): string {
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export interface IndexedSelectOption {
  option: SelectOption;
  disabled: boolean;
  disabledReason?: string;
}

interface CompiledSearchEntry {
  option: SelectOption;
  foldedHaystack: string;
  hasRules: boolean;
}

const SEARCH_INDEX_CACHE = new WeakMap<SelectOption[], Map<string, CompiledSearchEntry[]>>();

function getCompiledIndex(options: SelectOption[], searchFields?: string[]): CompiledSearchEntry[] {
  const cacheKey = searchFields && searchFields.length > 0 ? searchFields.join('|') : '__default__';
  let byFields = SEARCH_INDEX_CACHE.get(options);
  if (byFields) {
    const existing = byFields.get(cacheKey);
    if (existing) return existing;
  } else {
    byFields = new Map();
    SEARCH_INDEX_CACHE.set(options, byFields);
  }

  const compiled: CompiledSearchEntry[] = options.map((opt) => {
    const parts: string[] = [];
    if (searchFields && searchFields.length > 0) {
      const record = opt as unknown as Record<string, unknown>;
      for (const field of searchFields) {
        const val = record[field];
        if (Array.isArray(val)) parts.push(val.map(String).join(' '));
        else if (val !== undefined && val !== null) parts.push(String(val));
      }
    } else {
      parts.push(opt.label, opt.sublabel ?? '', opt.code ?? '', ...(opt.keywords ?? []));
    }

    return {
      option: opt,
      foldedHaystack: foldDiacritics(parts.join(' ')),
      hasRules: Boolean(opt.permissions || opt.visibleWhen || opt.disabledWhen),
    };
  });

  byFields.set(cacheKey, compiled);
  return compiled;
}

/**
 * Splits a label into highlighted / non-highlighted segments for search rendering.
 */
export function splitHighlightSegments(
  text: string,
  query: string
): Array<{ text: string; match: boolean }> {
  const q = query.trim();
  if (!q) return [{ text, match: false }];
  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  const idx = lowerText.indexOf(lowerQ);
  if (idx === -1) return [{ text, match: false }];

  const result: Array<{ text: string; match: boolean }> = [];
  if (idx > 0) result.push({ text: text.slice(0, idx), match: false });
  result.push({ text: text.slice(idx, idx + q.length), match: true });
  if (idx + q.length < text.length) {
    result.push({ text: text.slice(idx + q.length), match: false });
  }
  return result;
}

/**
 * Performs WeakMap-cached diacritic-insensitive FE filtering across label, sublabel, code,
 * keywords, or custom searchFields, applying option-level RBAC, visibleWhen, disabledWhen,
 * and sibling-row exclusion in a single pass.
 */
export function filterAndNormalizeOptions(
  options: SelectOption[],
  query: string,
  ctx: RuleContext,
  optionsCfg: {
    searchFields?: string[];
    excludedSiblingValues?: Set<unknown>;
  } = {}
): IndexedSelectOption[] {
  const q = foldDiacritics(query.trim());
  const excluded = optionsCfg.excludedSiblingValues;
  const compiled = getCompiledIndex(options, optionsCfg.searchFields);
  const out: IndexedSelectOption[] = [];

  for (let i = 0; i < compiled.length; i++) {
    const entry = compiled[i];
    const opt = entry.option;
    if (opt.archived) continue;

    if (q && !entry.foldedHaystack.includes(q)) continue;

    if (entry.hasRules) {
      if (opt.permissions && evaluatePermission(opt.permissions, ctx.permissions) === 'hidden') {
        continue;
      }
      if (opt.visibleWhen && !evaluateCondition(opt.visibleWhen, ctx, true)) {
        continue;
      }
    }

    const siblingConflict = Boolean(excluded && opt.value !== null && excluded.has(opt.value));
    const condDisabled = entry.hasRules && opt.disabledWhen
      ? evaluateCondition(opt.disabledWhen, ctx, false)
      : false;

    out.push({
      option: opt,
      disabled: siblingConflict || condDisabled,
      disabledReason: siblingConflict
        ? 'Already selected in another row'
        : condDisabled
          ? opt.disabledReason
          : undefined,
    });
  }

  return out;
}
