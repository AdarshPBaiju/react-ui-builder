export interface ProgressSnapshot {
  percent: number;
  loadedBytes: number;
  totalBytes: number;
  speedBytesPerSec: number;
  etaSeconds: number | null;
  stageLabel?: string;
}

export class ProgressTracker {
  private startedAt = Date.now();
  private snapshot: ProgressSnapshot = {
    percent: 0,
    loadedBytes: 0,
    totalBytes: 0,
    speedBytesPerSec: 0,
    etaSeconds: null,
  };

  reset(totalBytes = 0, stageLabel?: string) {
    this.startedAt = Date.now();
    this.snapshot = {
      percent: 0,
      loadedBytes: 0,
      totalBytes,
      speedBytesPerSec: 0,
      etaSeconds: null,
      stageLabel,
    };
  }

  update(loadedBytes: number, totalBytes: number, stageLabel?: string): ProgressSnapshot {
    const elapsedSec = Math.max(0.1, (Date.now() - this.startedAt) / 1000);
    const speed = loadedBytes / elapsedSec;
    const safeTotal = Math.max(totalBytes, loadedBytes, 1);
    const percent = Math.min(100, Math.round((loadedBytes / safeTotal) * 100));
    const remainingBytes = Math.max(0, safeTotal - loadedBytes);
    const eta = speed > 0 ? Math.ceil(remainingBytes / speed) : null;

    this.snapshot = {
      percent,
      loadedBytes,
      totalBytes: safeTotal,
      speedBytesPerSec: Math.round(speed),
      etaSeconds: eta,
      stageLabel: stageLabel ?? this.snapshot.stageLabel,
    };
    return this.snapshot;
  }

  getSnapshot(): ProgressSnapshot {
    return this.snapshot;
  }
}
