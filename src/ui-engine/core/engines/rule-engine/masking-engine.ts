export type MaskingExecutionMode = 'fe' | 'be' | 'hybrid';

export type MaskingStrategy =
  | 'last4'
  | 'first-last'
  | 'email'
  | 'phone'
  | 'card'
  | 'token-prefix'
  | 'full'
  | 'regex';

export interface MaskingConfig {
  enabled?: boolean;
  /** 'fe': mask in browser, 'be': trust/display pre-masked BE string (with reveal hook), 'hybrid': mask + BE reveal endpoint */
  mode?: MaskingExecutionMode | 'inherit';
  strategy?: MaskingStrategy;
  maskChar?: string;
  showFirst?: number;
  showLast?: number;
  preserveSeparators?: boolean;
  customPattern?: string;
  customReplacement?: string;
  /** Allow authorized roles/scopes to temporarily unmask the ID */
  allowReveal?: boolean;
  revealScopes?: string[];
  autoHideAfterMs?: number;
  /** Server-side reveal endpoint or callback for BE / Hybrid modes */
  revealEndpoint?: string;
  onReveal?: (ctx: { path: string; maskedValue: string; rawValue?: unknown }) => Promise<string>;
}

export interface GlobalMaskingControlConfig {
  defaultMode: MaskingExecutionMode;
  defaultStrategy: MaskingStrategy;
  maskChar: string;
  allowTemporaryReveal: boolean;
  autoHideAfterMs: number;
  auditRevealEvents: boolean;
}

function repeatMask(count: number, ch: string): string {
  return ch.repeat(Math.max(1, count));
}

/**
 * Formats an ID/PII string using configurable masking strategies,
 * or safely passes through already-masked BE payloads when configured for BE mode.
 */
export function applyIdMask(
  rawValue: unknown,
  config: MaskingConfig = {}
): { masked: string; isAlreadyMasked: boolean; strategy: MaskingStrategy; mode: MaskingExecutionMode } {
  const strategy: MaskingStrategy = config.strategy ?? 'last4';
  const mode: MaskingExecutionMode = config.mode && config.mode !== 'inherit' ? config.mode : 'fe';
  const ch = (config.maskChar && config.maskChar[0]) || '•';
  const raw = rawValue === null || rawValue === undefined ? '' : String(rawValue);

  if (!raw) {
    return { masked: repeatMask(4, ch), isAlreadyMasked: false, strategy, mode };
  }

  // Detect already pre-masked BE strings (e.g. "•••• 8492" or "****-1234" or "XXXX8912")
  const looksPreMasked =
    raw.includes('•') || /\*{2,}|X{3,}/i.test(raw);
  if ((mode === 'be' || mode === 'hybrid') && looksPreMasked) {
    return { masked: raw, isAlreadyMasked: true, strategy, mode };
  }

  if (strategy === 'regex' && config.customPattern) {
    try {
      const re = new RegExp(config.customPattern, 'g');
      return {
        masked: raw.replace(re, config.customReplacement ?? repeatMask(4, ch)),
        isAlreadyMasked: false,
        strategy,
        mode,
      };
    } catch {
      // Fall back to default last4 below
    }
  }

  if (strategy === 'full') {
    return { masked: repeatMask(Math.min(12, Math.max(4, raw.length)), ch), isAlreadyMasked: false, strategy, mode };
  }

  if (strategy === 'email') {
    const at = raw.indexOf('@');
    if (at > 1) {
      const local = raw.slice(0, at);
      const domain = raw.slice(at);
      const maskedLocal =
        local.length <= 2
          ? `${local[0]}${repeatMask(3, ch)}`
          : `${local[0]}${repeatMask(Math.min(6, local.length - 2), ch)}${local.slice(-1)}`;
      return { masked: `${maskedLocal}${domain}`, isAlreadyMasked: false, strategy, mode };
    }
  }

  if (strategy === 'phone') {
    const plusPrefix = raw.startsWith('+') ? raw.slice(0, 3) + ' ' : '';
    const digits = raw.replace(/\D/g, '');
    if (digits.length > 4) {
      const last = digits.slice(-4);
      const midLen = Math.max(4, Math.min(8, digits.length - 4));
      return {
        masked: `${plusPrefix}${repeatMask(midLen, ch)} ${last}`,
        isAlreadyMasked: false,
        strategy,
        mode,
      };
    }
  }

  if (strategy === 'card') {
    const alnum = raw.replace(/\s+/g, '');
    const last4 = alnum.slice(-4);
    const blk = repeatMask(4, ch);
    return {
      masked: `${blk} ${blk} ${blk} ${last4}`,
      isAlreadyMasked: false,
      strategy,
      mode,
    };
  }

  if (strategy === 'token-prefix') {
    const underscore = raw.indexOf('_');
    const dash = raw.indexOf('-');
    const splitAt = underscore > 0 && underscore < 10 ? underscore : dash > 0 && dash < 10 ? dash : -1;
    if (splitAt > 0) {
      const prefix = raw.slice(0, splitAt + 1);
      const tail = raw.slice(-4);
      return {
        masked: `${prefix}${repeatMask(6, ch)}${tail}`,
        isAlreadyMasked: false,
        strategy,
        mode,
      };
    }
  }

  if (strategy === 'first-last') {
    const firstN = config.showFirst ?? 2;
    const lastN = config.showLast ?? 3;
    if (raw.length <= firstN + lastN) {
      return { masked: repeatMask(Math.max(4, raw.length), ch), isAlreadyMasked: false, strategy, mode };
    }
    return {
      masked: `${raw.slice(0, firstN)}${repeatMask(Math.min(8, raw.length - firstN - lastN), ch)}${raw.slice(-lastN)}`,
      isAlreadyMasked: false,
      strategy,
      mode,
    };
  }

  // Default: last4 (optionally preserving dash separators or custom showLast)
  const lastN = config.showLast ?? 4;
  if (raw.length <= lastN) {
    return { masked: repeatMask(4, ch), isAlreadyMasked: false, strategy, mode };
  }
  if (config.preserveSeparators && /[- ]/.test(raw)) {
    let seenChars = 0;
    const chars = raw.split('');
    for (let i = chars.length - 1; i >= 0; i--) {
      if (chars[i] === '-' || chars[i] === ' ') continue;
      seenChars++;
      if (seenChars > lastN) chars[i] = ch;
    }
    return { masked: chars.join(''), isAlreadyMasked: false, strategy, mode };
  }
  return {
    masked: `${repeatMask(Math.min(6, Math.max(4, raw.length - lastN)), ch)} ${raw.slice(-lastN)}`,
    isAlreadyMasked: false,
    strategy,
    mode,
  };
}
