import React, { useMemo } from 'react';
import { compileColorTokens, type ResolvedThemeMode } from '../../core/engines/color-engine/scale-generator';
import { useUIControl } from '../providers/UIControlProvider';

export interface ThemeScopeProps {
  mode: ResolvedThemeMode;
  brandSeed?: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Isolated mixed-theme island (e.g. dark FlowCanvas inside a light app,
 * or light Invoice Preview inside a dark app) using pure CSS custom property scoping.
 */
export const ThemeScope: React.FC<ThemeScopeProps> = ({ mode, brandSeed, className = '', children }) => {
  const { resolved } = useUIControl();

  const vars = useMemo(() => {
    const sheet = compileColorTokens(
      {
        ...resolved.theme,
        seeds: brandSeed ? { ...resolved.theme.seeds, brand: brandSeed } : resolved.theme.seeds,
      },
      mode
    );
    return {
      ...sheet.cssVars,
      colorScheme: sheet.colorScheme,
    };
  }, [resolved.theme, mode, brandSeed]);

  return (
    <div
      data-uie-theme-island={mode}
      className={`uie-container-scope ${className}`}
      style={{
        ...(vars as React.CSSProperties),
        backgroundColor: 'var(--uie-bg-canvas)',
        color: 'var(--uie-text-primary)',
      }}
    >
      {children}
    </div>
  );
};
