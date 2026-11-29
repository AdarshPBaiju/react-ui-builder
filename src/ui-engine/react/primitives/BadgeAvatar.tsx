import React from 'react';
import { useUIControl } from '../providers/UIControlProvider';

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

const TONE_MAP: Record<BadgeTone, { bg: string; fg: string; soft: string }> = {
  neutral: { bg: 'var(--uie-text-secondary)', fg: 'var(--uie-bg-surface)', soft: 'var(--uie-bg-subtle)' },
  primary: { bg: 'var(--uie-accent-primary)', fg: 'var(--uie-on-accent)', soft: 'var(--uie-accent-soft)' },
  success: { bg: 'var(--uie-success)', fg: 'var(--uie-on-success)', soft: 'var(--uie-success-soft)' },
  warning: { bg: 'var(--uie-warning)', fg: 'var(--uie-on-warning)', soft: 'var(--uie-warning-soft)' },
  danger: { bg: 'var(--uie-danger)', fg: 'var(--uie-on-danger)', soft: 'var(--uie-danger-soft)' },
  info: { bg: 'var(--uie-info)', fg: 'var(--uie-on-info)', soft: 'var(--uie-info-soft)' },
};

export const Badge: React.FC<{
  tone?: BadgeTone;
  variant?: 'soft' | 'solid' | 'outline' | 'dot';
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'neutral', variant: propVar, children, className = '' }) => {
  const { resolved } = useUIControl();
  const cfg = resolved.primitives.badges;
  const variant = propVar ?? cfg.variant;
  const colors = TONE_MAP[tone];
  const radius = cfg.shape === 'pill' ? 'rounded-full' : cfg.shape === 'square' ? 'rounded-[2px]' : 'rounded-[var(--uie-radius-sm)]';

  const style: React.CSSProperties =
    variant === 'solid'
      ? { backgroundColor: colors.bg, color: colors.fg, borderColor: colors.bg }
      : variant === 'outline'
        ? { backgroundColor: 'transparent', color: colors.bg, borderColor: colors.bg }
        : { backgroundColor: colors.soft, color: tone === 'neutral' ? 'var(--uie-text-primary)' : colors.bg, borderColor: 'transparent' };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium border ${radius} ${className}`}
      style={style}
    >
      {variant === 'dot' && (
        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: colors.bg }} />
      )}
      {children}
    </span>
  );
};

export const Avatar: React.FC<{
  name: string;
  src?: string;
  sizePx?: number;
}> = ({ name, src, sizePx = 32 }) => {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <span
      style={{ width: sizePx, height: sizePx }}
      className="inline-flex items-center justify-center rounded-full overflow-hidden text-xs font-semibold bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] border border-[var(--uie-border-subtle)] shrink-0"
    >
      {src ? <img src={src} alt={name} className="w-full h-full object-cover" /> : initials || '?'}
    </span>
  );
};
