import type { UIControlConfig } from './types';
import { compileResolvedCssVars, resolveUIControl } from './resolver';
import type { ResolvedThemeMode } from '../color-engine/scale-generator';

/**
 * Generates full SSR <style> tag from UIControlConfig for Next.js App Router / SSR
 * so tokens, typography, radii, and colors exist on first HTML byte.
 */
export function getSSRTokenStyleTag(
  config: UIControlConfig,
  resolvedMode: ResolvedThemeMode = 'light',
  selector = '[data-uie-root], :root'
): string {
  const slice = resolveUIControl(config, { resolvedThemeMode: resolvedMode });
  const vars = compileResolvedCssVars(slice, resolvedMode);
  const body = Object.entries(vars)
    .map(([k, v]) => `${k}: ${v};`)
    .join(' ');
  const colorScheme = resolvedMode === 'light' || resolvedMode === 'high-contrast-light' ? 'light' : 'dark';
  return `<style id="uie-ssr-tokens">${selector} { color-scheme: ${colorScheme}; ${body} }</style>`;
}
