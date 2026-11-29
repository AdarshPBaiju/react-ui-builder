import type { ColorThemeControlConfig, ThemeMode } from '../control-engine/types';
import { compileColorTokens, type ResolvedThemeMode } from './scale-generator';

/**
 * Generates an inline <style> tag string for Next.js SSR / RSC so resolved
 * --uie-* variables exist on the very first HTML byte with zero FOUC.
 */
export function getSSRThemeStyleTag(
  themeConfig: ColorThemeControlConfig,
  cookieMode?: ThemeMode,
  selector = '[data-uie-root], :root'
): string {
  const requested = cookieMode ?? themeConfig.mode;
  const resolved: ResolvedThemeMode = requested === 'system' ? 'light' : requested;
  const sheet = compileColorTokens(themeConfig, resolved);
  const declarations = Object.entries(sheet.cssVars)
    .map(([key, val]) => `${key}: ${val};`)
    .join(' ');
  return `<style id="uie-ssr-theme">${selector} { color-scheme: ${sheet.colorScheme}; ${declarations} }</style>`;
}

export const SPA_PREPAINT_BOOT_SCRIPT =
  `(function(){try{var k='uie-theme-mode',m=localStorage.getItem(k);if(!m){var c=document.cookie.match(/(?:^|; )uie-theme=([^;]+)/);m=c?decodeURIComponent(c[1]):'system';}var r=m==='system'?(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'):m;var d=document.documentElement;d.setAttribute('data-uie-mode',r);d.style.colorScheme=r.indexOf('dark')!==-1||r==='dim'?'dark':'light';}catch(e){}})();`;
