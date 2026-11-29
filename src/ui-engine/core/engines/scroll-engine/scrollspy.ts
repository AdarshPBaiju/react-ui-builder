export interface ScrollspySectionMetric {
  id: string;
  top: number;
  bottom: number;
  visible: boolean;
}

/**
 * Pure selector picking the active section closest to `anchorTopPx` without forced layout thrash.
 */
export function selectActiveScrollspyId(
  sections: readonly ScrollspySectionMetric[],
  anchorTopPx = 0
): string | null {
  if (!sections.length) return null;

  const visible = sections.filter((s) => s.visible);
  const pool = visible.length > 0 ? visible : sections;

  let bestId = pool[0].id;
  let bestScore = Infinity;
  for (const s of pool) {
    const distance = Math.abs(s.top - anchorTopPx);
    if (distance < bestScore) {
      bestScore = distance;
      bestId = s.id;
    }
  }
  return bestId;
}

export function createScrollspyObserver(
  elements: Array<{ id: string; el: HTMLElement | null }>,
  onActiveChange: (activeId: string | null) => void,
  options?: { root?: Element | null; rootMargin?: string; anchorTopPx?: number }
): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    onActiveChange(elements[0]?.id ?? null);
    return () => {};
  }

  const metricsMap = new Map<string, ScrollspySectionMetric>();
  const idByEl = new Map<Element, string>();

  for (const item of elements) {
    if (item.el) {
      idByEl.set(item.el, item.id);
      metricsMap.set(item.id, { id: item.id, top: 0, bottom: 0, visible: false });
    }
  }

  if (idByEl.size === 0) return () => {};

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const id = idByEl.get(entry.target);
        if (!id) continue;
        metricsMap.set(id, {
          id,
          top: entry.boundingClientRect.top,
          bottom: entry.boundingClientRect.bottom,
          visible: entry.isIntersecting,
        });
      }
      onActiveChange(
        selectActiveScrollspyId(Array.from(metricsMap.values()), options?.anchorTopPx ?? 80)
      );
    },
    {
      root: options?.root ?? null,
      rootMargin: options?.rootMargin ?? '-12% 0px -68% 0px',
      threshold: [0, 0.1, 0.5, 1],
    }
  );

  for (const el of idByEl.keys()) {
    observer.observe(el);
  }

  return () => observer.disconnect();
}
