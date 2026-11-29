import React from 'react';
import { useUIControl } from '../providers/UIControlProvider';

/**
 * Drop-in wrapper for legacy non-schema UI components to render consistent
 * token-styled auto-skeleton overlays during async reloads.
 */
export const AutoSkeletonBoundary: React.FC<{
  loading: boolean;
  fallbackHeightPx?: number;
  children: React.ReactNode;
}> = ({ loading, fallbackHeightPx = 120, children }) => {
  const { resolved } = useUIControl();
  const animClass = resolved.loading.animation === 'shimmer' ? 'uie-skeleton-shimmer' : 'uie-skeleton-pulse';

  if (loading) {
    return (
      <div
        aria-busy="true"
        data-uie-skel="true"
        className={`uie-skeleton-block ${animClass} w-full`}
        style={{ minHeight: fallbackHeightPx }}
      />
    );
  }

  return <div className="uie-crossfade">{children}</div>;
};
