import type { OverlayLayerConfig } from '../../schemas/overlay.schema';

export class OverlayStore {
  private stack: OverlayLayerConfig[] = [];
  private listeners = new Set<() => void>();

  getStack = (): OverlayLayerConfig[] => this.stack;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  open(layer: OverlayLayerConfig) {
    const exists = this.stack.some((l) => l.id === layer.id);
    this.stack = exists
      ? this.stack.map((l) => (l.id === layer.id ? layer : l))
      : [...this.stack, layer];
    this.emit();
  }

  update(id: string, patch: Partial<OverlayLayerConfig>) {
    this.stack = this.stack.map((l) => (l.id === id ? { ...l, ...patch } : l));
    this.emit();
  }

  requestClose(id: string): 'closed' | 'confirm-dirty' {
    const target = this.stack.find((l) => l.id === id);
    if (!target) return 'closed';
    if (target.dirty) {
      return 'confirm-dirty';
    }
    this.forceClose(id);
    return 'closed';
  }

  forceClose(id: string) {
    this.stack = this.stack.filter((l) => l.id !== id);
    this.emit();
  }

  closeTop(): 'closed' | 'confirm-dirty' | 'empty' {
    if (this.stack.length === 0) return 'empty';
    const top = this.stack[this.stack.length - 1];
    return this.requestClose(top.id);
  }

  private emit() {
    for (const l of this.listeners) l();
  }
}
