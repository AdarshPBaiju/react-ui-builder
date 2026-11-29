import { eventMatchesCombo, parseKeyStep, type NormalizedKeyCombo } from './parser';

export interface KeyBindingEntry {
  id: string;
  scope: string;
  sequence: string;
  steps: NormalizedKeyCombo[];
  allowInInputs?: boolean;
  allowRepeat?: boolean;
  description?: string;
  handler: (ev: KeyboardEvent) => void;
}

/**
 * Sequential chord + single-combo matcher with configurable chordTimeoutMs.
 */
export class KeyTrieMatcher {
  private buffer: string[] = [];
  private bufferTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private chordTimeoutMs = 750) {}

  getChordBuffer(): string[] {
    return this.buffer;
  }

  clearBuffer() {
    this.buffer = [];
    if (this.bufferTimer) {
      clearTimeout(this.bufferTimer);
      this.bufferTimer = null;
    }
  }

  match(
    ev: KeyboardEvent,
    entries: KeyBindingEntry[],
    disableSingleKeyShortcuts = false
  ): { matched?: KeyBindingEntry; pendingChord: string[] } {
    for (const entry of entries) {
      if (ev.repeat && !entry.allowRepeat) continue;
      if (disableSingleKeyShortcuts && entry.steps.length === 1 && entry.steps[0].isSingleCharacter) {
        continue;
      }

      const stepIdx = this.buffer.length;
      if (stepIdx < entry.steps.length && eventMatchesCombo(ev, entry.steps[stepIdx])) {
        if (stepIdx === entry.steps.length - 1) {
          this.clearBuffer();
          return { matched: entry, pendingChord: [] };
        }
      }
    }

    // Check if current key starts or advances any multi-step chord
    const nextIdx = this.buffer.length;
    const partial = entries.some(
      (e) => e.steps.length > nextIdx + 1 && eventMatchesCombo(ev, e.steps[nextIdx])
    );

    if (partial) {
      this.buffer = [...this.buffer, ev.key.toLowerCase()];
      if (this.bufferTimer) clearTimeout(this.bufferTimer);
      this.bufferTimer = setTimeout(() => {
        this.buffer = [];
      }, this.chordTimeoutMs);
      return { pendingChord: this.buffer };
    }

    this.clearBuffer();
    return { pendingChord: [] };
  }
}

export function compileBindingSteps(sequence: string): NormalizedKeyCombo[] {
  return sequence
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(parseKeyStep);
}
