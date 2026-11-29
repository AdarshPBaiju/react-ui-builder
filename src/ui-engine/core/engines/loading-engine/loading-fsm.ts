export type LoadingPhase = 'idle' | 'delaying' | 'skeleton' | 'slow' | 'stalled' | 'ready';

export interface LoadingTimingConfig {
  delayMs: number;        // Default: 150
  minDurationMs: number;  // Default: 300
  slowThresholdMs: number;  // Default: 4000
  stallThresholdMs: number; // Default: 12000
}

/**
 * Anti-flicker loading state machine:
 * - Fast < delayMs responses never flash a skeleton.
 * - Once visible, skeleton holds for at least minDurationMs.
 * - Escalates to slow / stalled hints on flaky networks.
 */
export class LoadingFsm {
  private phase: LoadingPhase = 'idle';
  private skeletonShownAt = 0;
  private timers: Array<ReturnType<typeof setTimeout>> = [];
  private listeners = new Set<() => void>();

  constructor(private config: LoadingTimingConfig) {}

  getPhase = (): LoadingPhase => this.phase;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  start() {
    this.clearTimers();
    this.phase = 'delaying';
    this.emit();

    const tDelay = setTimeout(() => {
      if (this.phase === 'delaying') {
        this.skeletonShownAt = Date.now();
        this.phase = 'skeleton';
        this.emit();
      }
    }, this.config.delayMs);

    const tSlow = setTimeout(() => {
      if (this.phase === 'skeleton') {
        this.phase = 'slow';
        this.emit();
      }
    }, this.config.slowThresholdMs);

    const tStall = setTimeout(() => {
      if (this.phase === 'skeleton' || this.phase === 'slow') {
        this.phase = 'stalled';
        this.emit();
      }
    }, this.config.stallThresholdMs);

    this.timers.push(tDelay, tSlow, tStall);
  }

  finish() {
    this.clearTimers();
    if (this.phase === 'idle' || this.phase === 'delaying') {
      this.phase = 'ready';
      this.emit();
      return;
    }

    const elapsed = Date.now() - this.skeletonShownAt;
    const remaining = Math.max(0, this.config.minDurationMs - elapsed);
    if (remaining === 0) {
      this.phase = 'ready';
      this.emit();
    } else {
      const tHold = setTimeout(() => {
        this.phase = 'ready';
        this.emit();
      }, remaining);
      this.timers.push(tHold);
    }
  }

  private clearTimers() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }

  private emit() {
    for (const l of this.listeners) l();
  }

  destroy() {
    this.clearTimers();
    this.listeners.clear();
  }
}
