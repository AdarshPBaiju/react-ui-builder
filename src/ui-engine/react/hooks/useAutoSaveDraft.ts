import { useEffect, useState } from 'react';
import type { FormLayoutNode } from '../../core/schemas/form.schema';
import type { FormStore } from '../../core/engines/form-engine/form-store';
import { deleteByPath, stripInternalMetadata } from '../../core/engines/form-engine/path-utils';
import { useEngine } from '../providers/EngineProvider';

function collectSensitivePaths(nodes: FormLayoutNode[], out = new Set<string>(), prefix = ''): Set<string> {
  for (const n of nodes) {
    if (n.kind === 'field' && n.sensitive) out.add(prefix ? `${prefix}.${n.name}` : n.name);
    else if (n.kind === 'repeater') {
      const repeaterPath = `${prefix ? `${prefix}.` : ''}${n.name}`;
      for (const field of n.fields) {
        if (field.sensitive) out.add(`${repeaterPath}.*.${field.name}`);
      }
      if (n.itemLayout) collectSensitivePaths(n.itemLayout, out, `${repeaterPath}.*`);
    } else if ('children' in n && Array.isArray(n.children)) {
      collectSensitivePaths(n.children, out, prefix);
    }
  }
  return out;
}

function deleteSensitivePaths(values: Record<string, unknown>, paths: Set<string>): Record<string, unknown> {
  let result = values;
  for (const path of paths) {
    if (!path.includes('.*.')) {
      result = deleteByPath(result, path);
      continue;
    }
    const [arrayPath, fieldPath] = path.split('.*.');
    const rows = arrayPath ? arrayPath.split('.').reduce<unknown>((value, key) =>
      value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined, result) : undefined;
    if (!Array.isArray(rows)) continue;
    rows.forEach((row, index) => {
      if (row && typeof row === 'object') result = deleteByPath(result, `${arrayPath}.${index}.${fieldPath}`);
    });
  }
  return result;
}

/**
 * PII-safe draft persistence: strips any field marked `sensitive: true`
 * before writing to localStorage/StorageAdapter and offers draft restore.
 */
export function useAutoSaveDraft(store: FormStore, enabled = false, entityKey = 'new') {
  const { adapters } = useEngine();
  const storageKey = `uie:draft:${store.schema.id}:${store.schema.schemaVersion ?? '1.0'}:${entityKey}`;
  const [pendingDraft, setPendingDraft] = useState<{ savedAt: number; values: Record<string, unknown> } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const raw = adapters.storage.getItem(storageKey);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { savedAt: number; values: Record<string, unknown> };
        if (parsed?.values) setPendingDraft(parsed);
      } catch {
        // Ignore malformed drafts
      }
    }
  }, [adapters.storage, enabled, storageKey]);

  useEffect(() => {
    if (!enabled) return;
    const sensitivePaths = collectSensitivePaths(store.schema.layout);
    let timer: ReturnType<typeof setTimeout> | null = null;

    const unsub = store.subscribe(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        let sanitized = stripInternalMetadata(store.getSnapshot().values);
        sanitized = deleteSensitivePaths(sanitized, sensitivePaths);
        adapters.storage.setItem(storageKey, JSON.stringify({ savedAt: Date.now(), values: sanitized }));
      }, 600);
    });

    return () => {
      unsub();
      if (timer) clearTimeout(timer);
    };
  }, [adapters.storage, enabled, storageKey, store]);

  return {
    pendingDraft,
    restoreDraft: () => {
      if (!pendingDraft) return;
      for (const [k, v] of Object.entries(pendingDraft.values)) {
        store.setValue(k, v, { discrete: true });
      }
      setPendingDraft(null);
    },
    discardDraft: () => {
      adapters.storage.removeItem(storageKey);
      setPendingDraft(null);
    },
  };
}
