import { useEffect, useState } from 'react';
import type { FormLayoutNode } from '../../core/schemas/form.schema';
import type { FormStore } from '../../core/engines/form-engine/form-store';
import { deleteByPath, stripInternalMetadata } from '../../core/engines/form-engine/path-utils';
import { useEngine } from '../providers/EngineProvider';

function collectSensitivePaths(nodes: FormLayoutNode[], out = new Set<string>()): Set<string> {
  for (const n of nodes) {
    if (n.kind === 'field' && n.sensitive) out.add(n.name);
    else if ('children' in n && Array.isArray(n.children)) collectSensitivePaths(n.children, out);
  }
  return out;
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
        for (const p of sensitivePaths) {
          sanitized = deleteByPath(sanitized, p);
        }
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
