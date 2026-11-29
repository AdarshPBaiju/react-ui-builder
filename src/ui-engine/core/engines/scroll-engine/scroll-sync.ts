export interface PairedScrollOptions {
  axis?: 'vertical' | 'horizontal' | 'both';
  mode?: 'pixel' | 'proportional';
}

export function computeSyncedScrollOffset(params: {
  sourceOffset: number;
  sourceScrollSpan: number;
  sourceClientSpan: number;
  targetScrollSpan: number;
  targetClientSpan: number;
  mode?: 'pixel' | 'proportional';
}): number {
  const {
    sourceOffset,
    sourceScrollSpan,
    sourceClientSpan,
    targetScrollSpan,
    targetClientSpan,
    mode = 'proportional',
  } = params;
  const targetMax = Math.max(0, targetScrollSpan - targetClientSpan);
  if (mode === 'pixel') {
    return Math.max(0, Math.min(targetMax, sourceOffset));
  }
  const sourceMax = Math.max(1, sourceScrollSpan - sourceClientSpan);
  const ratio = Math.max(0, Math.min(1, sourceOffset / sourceMax));
  return Math.round(ratio * targetMax);
}

/**
 * Attaches passive synchronized scrolling across multiple containers with a single-frame
 * rAF re-entrancy guard to prevent ping-pong loops.
 */
export function attachPairedScrollSync(
  elements: Array<HTMLElement | null | undefined>,
  options: PairedScrollOptions = {}
): () => void {
  const valid = elements.filter((el): el is HTMLElement => Boolean(el));
  if (valid.length < 2) return () => {};

  const axis = options.axis ?? 'vertical';
  const mode = options.mode ?? 'proportional';
  let activeDriver: HTMLElement | null = null;
  let rafId = 0;

  const cleanups = valid.map((source) => {
    const onScroll = () => {
      if (activeDriver && activeDriver !== source) return;
      activeDriver = source;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        for (const target of valid) {
          if (target === source) continue;
          if (axis === 'vertical' || axis === 'both') {
            target.scrollTop = computeSyncedScrollOffset({
              sourceOffset: source.scrollTop,
              sourceScrollSpan: source.scrollHeight,
              sourceClientSpan: source.clientHeight,
              targetScrollSpan: target.scrollHeight,
              targetClientSpan: target.clientHeight,
              mode,
            });
          }
          if (axis === 'horizontal' || axis === 'both') {
            target.scrollLeft = computeSyncedScrollOffset({
              sourceOffset: source.scrollLeft,
              sourceScrollSpan: source.scrollWidth,
              sourceClientSpan: source.clientWidth,
              targetScrollSpan: target.scrollWidth,
              targetClientSpan: target.clientWidth,
              mode,
            });
          }
        }
        requestAnimationFrame(() => {
          if (activeDriver === source) activeDriver = null;
        });
      });
    };

    source.addEventListener('scroll', onScroll, { passive: true });
    return () => source.removeEventListener('scroll', onScroll);
  });

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    cleanups.forEach((fn) => fn());
  };
}
