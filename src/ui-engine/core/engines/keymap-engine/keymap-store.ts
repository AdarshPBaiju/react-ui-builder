import { compileBindingSteps, KeyTrieMatcher, type KeyBindingEntry } from './trie';
import { isBypassedElement, isInputElement, ScopeStack, type KeymapScope } from './scope-stack';

export interface KeymapStoreConfig {
  enabled: boolean;
  chordTimeoutMs: number;
  disableSingleKeyShortcuts: boolean;
  bypassSelectors: string[];
}

export class KeymapStore {
  readonly scopeStack = new ScopeStack();
  private matcher: KeyTrieMatcher;
  private bindings = new Map<string, KeyBindingEntry>();
  private overrides = new Map<string, string>();
  private chordBuffer: string[] = [];
  private listeners = new Set<() => void>();

  constructor(private config: KeymapStoreConfig) {
    this.matcher = new KeyTrieMatcher(config.chordTimeoutMs);
  }

  getChordBuffer = (): string[] => this.chordBuffer;

  getAllBindings = (): KeyBindingEntry[] => [...this.bindings.values()];

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  register(entry: Omit<KeyBindingEntry, 'steps'>): () => void {
    const sequence = this.overrides.get(entry.id) ?? entry.sequence;
    this.bindings.set(entry.id, {
      ...entry,
      sequence,
      steps: compileBindingSteps(sequence),
    });
    this.emit();
    return () => {
      this.bindings.delete(entry.id);
      this.emit();
    };
  }

  setOverride(id: string, sequence: string) {
    this.overrides.set(id, sequence);
    const existing = this.bindings.get(id);
    if (existing) {
      this.bindings.set(id, {
        ...existing,
        sequence,
        steps: compileBindingSteps(sequence),
      });
      this.emit();
    }
  }

  getEffectiveSequence(id: string, fallback = ''): string {
    return this.overrides.get(id) ?? this.bindings.get(id)?.sequence ?? fallback;
  }

  handleKeyDown = (ev: KeyboardEvent) => {
    if (!this.config.enabled || ev.isComposing) return;
    if (isBypassedElement(ev.target, this.config.bypassSelectors)) return;

    const inInput = isInputElement(ev.target);
    const eligible = [...this.bindings.values()]
      .filter((b) => this.scopeStack.isScopeActive(b.scope as KeymapScope))
      .filter((b) => !inInput || Boolean(b.allowInInputs))
      .sort((a, b) => this.scopeStack.sortPriority(a.scope as KeymapScope, b.scope as KeymapScope));

    const { matched, pendingChord } = this.matcher.match(
      ev,
      eligible,
      this.config.disableSingleKeyShortcuts
    );

    if (pendingChord.length !== this.chordBuffer.length) {
      this.chordBuffer = pendingChord;
      this.emit();
    }

    if (matched) {
      ev.preventDefault();
      ev.stopPropagation();
      matched.handler(ev);
    }
  };

  private emit() {
    for (const l of this.listeners) l();
  }
}
