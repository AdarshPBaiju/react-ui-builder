export interface ViewportRect {
  top: number;
  bottom: number;
}

export interface StickyScrollCalcInput {
  container: ViewportRect;
  target: ViewportRect;
  currentScrollTop: number;
  safeTopInsetPx?: number;
  safeBottomInsetPx?: number;
}

export function computeStickyAdjustedScrollTop(input: StickyScrollCalcInput): number | null {
  const topInset = Math.max(0, input.safeTopInsetPx ?? 16);
  const bottomInset = Math.max(0, input.safeBottomInsetPx ?? 16);

  const visibleTop = input.container.top + topInset;
  const visibleBottom = input.container.bottom - bottomInset;

  if (input.target.top >= visibleTop && input.target.bottom <= visibleBottom) {
    // Already completely within safe bounds -> avoid redundant scrolling
    return null;
  }

  if (input.target.top < visibleTop) {
    return Math.max(0, input.currentScrollTop - (visibleTop - input.target.top));
  }

  return Math.max(0, input.currentScrollTop + (input.target.bottom - visibleBottom));
}

export function scrollTargetIntoView(
  target: HTMLElement | null | undefined,
  options?: {
    container?: HTMLElement | null;
    safeTopInsetPx?: number;
    safeBottomInsetPx?: number;
    behavior?: ScrollBehavior;
  }
): void {
  if (!target || typeof window === 'undefined') return;
  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const resolvedBehavior: ScrollBehavior = prefersReduced ? 'auto' : options?.behavior ?? 'smooth';

  const container = options?.container;
  if (container) {
    const cRect = container.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    const nextTop = computeStickyAdjustedScrollTop({
      container: { top: cRect.top, bottom: cRect.bottom },
      target: { top: tRect.top, bottom: tRect.bottom },
      currentScrollTop: container.scrollTop,
      safeTopInsetPx: options?.safeTopInsetPx ?? 24,
      safeBottomInsetPx: options?.safeBottomInsetPx ?? 24,
    });
    if (nextTop !== null) {
      if (typeof container.scrollTo === 'function') {
        container.scrollTo({ top: nextTop, behavior: resolvedBehavior });
      } else {
        container.scrollTop = nextTop;
      }
    }
    return;
  }

  if (typeof target.scrollIntoView === 'function') {
    target.scrollIntoView({ behavior: resolvedBehavior, block: 'nearest' });
  }
}
