export interface NormalizedKeyCombo {
  mod: boolean;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
  key: string;
  isSingleCharacter: boolean;
}

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent);
}

const RESERVED_BROWSER_COMBOS = new Set(['$mod+w', '$mod+t', '$mod+r', '$mod+n', '$mod+q']);

export function isReservedBrowserShortcut(binding: string): boolean {
  return RESERVED_BROWSER_COMBOS.has(binding.toLowerCase().trim());
}

export function parseKeyStep(step: string): NormalizedKeyCombo {
  const parts = step.split('+').map((p) => p.trim());
  const rawKey = parts[parts.length - 1] ?? '';
  const mods = new Set(parts.slice(0, -1).map((m) => m.toLowerCase()));

  const mod = mods.has('$mod') || mods.has('mod');
  const ctrl = mods.has('ctrl') || mods.has('control');
  const meta = mods.has('meta') || mods.has('cmd');
  const alt = mods.has('alt') || mods.has('option');
  const shift = mods.has('shift');

  const keyLower = rawKey.toLowerCase();
  return {
    mod,
    ctrl,
    meta,
    alt,
    shift,
    key: keyLower,
    isSingleCharacter: !mod && !ctrl && !meta && !alt && rawKey.length === 1,
  };
}

export function eventMatchesCombo(ev: KeyboardEvent, combo: NormalizedKeyCombo, mac = isMacPlatform()): boolean {
  const modPressed = mac ? ev.metaKey : ev.ctrlKey;
  if (combo.mod && !modPressed) return false;
  if (!combo.mod && !combo.ctrl && ev.ctrlKey) return false;
  if (!combo.mod && !combo.meta && ev.metaKey) return false;
  if (combo.ctrl && !ev.ctrlKey) return false;
  if (combo.meta && !ev.metaKey) return false;
  if (combo.alt !== ev.altKey) return false;

  const evKey = (ev.key || '').toLowerCase();
  const evCode = (ev.code || '').toLowerCase();
  // Support physical KeyX bindings as well as character keys
  const keyMatches = evKey === combo.key || evCode === combo.key || evCode === `key${combo.key}`;
  if (!keyMatches) return false;

  // For printable single chars like '?' shift is already reflected in ev.key
  if (combo.shift && !ev.shiftKey) return false;
  return true;
}

export function formatShortcutDisplay(binding: string, mac = isMacPlatform()): string {
  return binding
    .split(' ')
    .map((step) =>
      step
        .replace(/\$mod/gi, mac ? '⌘' : 'Ctrl')
        .replace(/Shift/gi, mac ? '⇧' : 'Shift')
        .replace(/Alt/gi, mac ? '⌥' : 'Alt')
        .replace(/Enter/gi, '↵')
        .replace(/Escape/gi, 'Esc')
        .replace(/\+/g, mac ? '' : '+')
    )
    .join(' ');
}
