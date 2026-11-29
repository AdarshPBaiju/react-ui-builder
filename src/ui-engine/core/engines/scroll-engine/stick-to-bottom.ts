export interface StickToBottomMetrics {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  thresholdPx?: number;
}

export interface StickToBottomState {
  pinned: boolean;
  distanceFromBottomPx: number;
  hasUnreadBelow: boolean;
}

export function evaluateStickToBottom(metrics: StickToBottomMetrics): StickToBottomState {
  const threshold = Math.max(4, metrics.thresholdPx ?? 24);
  const maxScrollTop = Math.max(0, metrics.scrollHeight - metrics.clientHeight);
  const distanceFromBottomPx = Math.max(0, maxScrollTop - metrics.scrollTop);
  const pinned = distanceFromBottomPx <= threshold;
  return {
    pinned,
    distanceFromBottomPx,
    hasUnreadBelow: !pinned,
  };
}

/**
 * Pure-TS state machine for live telemetry / log streams & chat timelines.
 * Stays pinned to bottom until user intentionally scrolls up past `thresholdPx`.
 */
export class StickToBottomController {
  private pinned = true;
  private hasUnread = false;
  private readonly thresholdPx: number;

  constructor(thresholdPx = 24) {
    this.thresholdPx = Math.max(4, thresholdPx);
  }

  onScroll(metrics: StickToBottomMetrics): StickToBottomState {
    const res = evaluateStickToBottom({ ...metrics, thresholdPx: this.thresholdPx });
    this.pinned = res.pinned;
    if (this.pinned) {
      this.hasUnread = false;
    }
    return {
      pinned: this.pinned,
      distanceFromBottomPx: res.distanceFromBottomPx,
      hasUnreadBelow: this.hasUnread,
    };
  }

  onContentAppended(): { shouldAutoScroll: boolean; hasUnreadBelow: boolean } {
    if (this.pinned) {
      this.hasUnread = false;
      return { shouldAutoScroll: true, hasUnreadBelow: false };
    }
    this.hasUnread = true;
    return { shouldAutoScroll: false, hasUnreadBelow: true };
  }

  jumpToBottom(): void {
    this.pinned = true;
    this.hasUnread = false;
  }

  getState(): { pinned: boolean; hasUnreadBelow: boolean } {
    return { pinned: this.pinned, hasUnreadBelow: this.hasUnread };
  }
}
