import React, { forwardRef, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, Loader2 } from 'lucide-react';
import { useUIControl } from '../providers/UIControlProvider';
import { Kbd } from '../keymap/KeymapProvider';

/**
 * Lightweight UI-Engine Interactive Button primitive:
 * replaces raw `<button>` tags across navigation rails, tabs, cards, dropdown rows,
 * calendar cells, and inline controls while enforcing safe `type="button"` defaults
 * and token-controlled `.uie-focusable` rings.
 */
export const EngineButton = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement>
>(({ type = 'button', className = '', ...rest }, ref) => (
  <button
    ref={ref}
    type={type}
    className={`uie-focusable cursor-pointer disabled:cursor-not-allowed ${className}`}
    {...rest}
  />
));
EngineButton.displayName = 'EngineButton';

export type ButtonVariant = 'solid' | 'soft' | 'outline' | 'ghost' | 'link' | 'elevated' | 'glass' | 'brutal';
export type ButtonIntent = 'primary' | 'neutral' | 'success' | 'warning' | 'danger' | 'info';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  intent?: ButtonIntent;
  size?: ButtonSize;
  loading?: boolean;
  shortcut?: string;
  disabledReason?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'min-h-7 py-1 px-2.5 text-xs gap-1',
  sm: 'min-h-8 py-1.5 px-3 text-xs gap-1.5',
  md: 'min-h-9 py-2 px-3.5 text-sm gap-2',
  lg: 'min-h-11 py-2.5 px-5 text-base gap-2',
};

const INTENT_VAR: Record<ButtonIntent, { bg: string; soft: string; fg: string }> = {
  primary: { bg: 'var(--uie-accent-primary)', soft: 'var(--uie-accent-soft)', fg: 'var(--uie-on-accent)' },
  neutral: { bg: 'var(--uie-text-primary)', soft: 'var(--uie-bg-subtle)', fg: 'var(--uie-bg-surface)' },
  success: { bg: 'var(--uie-success)', soft: 'var(--uie-success-soft)', fg: 'var(--uie-on-success)' },
  warning: { bg: 'var(--uie-warning)', soft: 'var(--uie-warning-soft)', fg: 'var(--uie-on-warning)' },
  danger: { bg: 'var(--uie-danger)', soft: 'var(--uie-danger-soft)', fg: 'var(--uie-on-danger)' },
  info: { bg: 'var(--uie-info)', soft: 'var(--uie-info-soft)', fg: 'var(--uie-on-info)' },
};

export const Button: React.FC<ButtonProps> = ({
  variant: propVariant,
  intent = 'primary',
  size: propSize,
  loading = false,
  shortcut,
  disabledReason,
  leftIcon,
  rightIcon,
  children,
  disabled,
  className = '',
  style,
  title,
  type = 'button',
  ...rest
}) => {
  const { resolved } = useUIControl();
  const cfg = resolved.primitives.buttons;
  const variant = propVariant ?? (resolved.forms.inputVariant === 'brutal' ? 'brutal' : cfg.defaultVariant);
  const size = propSize ?? cfg.size;
  const isDisabled = Boolean(disabled || loading);
  const intentColors = INTENT_VAR[intent];

  const shapeClass =
    cfg.shape === 'pill'
      ? 'rounded-full'
      : cfg.shape === 'square'
        ? 'rounded-[2px]'
        : 'rounded-[var(--uie-radius-sm)]';

  const variantStyle: React.CSSProperties =
    variant === 'solid' || variant === 'elevated'
      ? {
          backgroundColor: intentColors.bg,
          color: intentColors.fg,
          borderColor: intentColors.bg,
          boxShadow: variant === 'elevated' ? 'var(--uie-shadow-md)' : undefined,
        }
      : variant === 'soft'
        ? {
            backgroundColor: intentColors.soft,
            color: intent === 'neutral' ? 'var(--uie-text-primary)' : intentColors.bg,
            borderColor: 'transparent',
          }
        : variant === 'outline'
          ? {
              backgroundColor: 'var(--uie-bg-surface)',
              color: intent === 'primary' || intent === 'neutral' ? 'var(--uie-text-primary)' : intentColors.bg,
              borderColor: 'var(--uie-border-default)',
            }
          : variant === 'brutal'
            ? {
                backgroundColor: intentColors.bg,
                color: intentColors.fg,
                borderColor: 'var(--uie-text-primary)',
                borderWidth: '2px',
                boxShadow: '3px 3px 0 0 var(--uie-text-primary)',
              }
            : {
                backgroundColor: 'transparent',
                color: intent === 'neutral' ? 'var(--uie-text-secondary)' : intentColors.bg,
                borderColor: 'transparent',
              };

  const variantClass = `uie-btn-${variant}`;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      title={isDisabled && disabledReason ? disabledReason : title}
      className={`uie-button uie-focusable ${variantClass} inline-flex items-center justify-center font-medium border transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
        SIZE_CLASSES[size]
      } ${shapeClass} ${cfg.uppercaseLabels ? 'uppercase tracking-wider' : ''} ${className}`}
      style={{ ...variantStyle, ...style }}
      {...rest}
    >
      <span className="uie-btn-stack">
        <span className={`uie-btn-content inline-flex items-center gap-1.5 ${loading ? 'invisible' : ''}`}>
          {leftIcon && <span className="uie-btn-icon">{leftIcon}</span>}
          {children != null && <span className="uie-btn-label">{children}</span>}
          {rightIcon && <span className="uie-btn-icon">{rightIcon}</span>}
          {shortcut && cfg.showKeycapHints && <Kbd binding={shortcut} />}
        </span>
        {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
      </span>
    </button>
  );
};

export interface IconButtonProps extends Omit<ButtonProps, 'children' | 'leftIcon' | 'rightIcon'> {
  ariaLabel: string;
  icon: React.ReactNode;
}

export const IconButton: React.FC<IconButtonProps> = ({ ariaLabel, icon, size = 'sm', className = '', ...rest }) => (
  <Button
    aria-label={ariaLabel}
    title={rest.title ?? ariaLabel}
    size={size}
    className={`uie-icon-button px-0 ${size === 'xs' ? 'w-7' : size === 'sm' ? 'w-8' : size === 'lg' ? 'w-11' : 'w-9'} ${className}`}
    {...rest}
  >
    {icon}
  </Button>
);

export const SplitButton: React.FC<{
  label: string;
  onClick: () => void;
  menuItems: Array<{ id: string; label: string; onSelect: () => void }>;
  intent?: ButtonIntent;
  loading?: boolean;
}> = ({ label, onClick, menuItems, intent = 'primary', loading }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative inline-flex">
      <Button intent={intent} loading={loading} onClick={onClick} className="rounded-r-none border-r-0">
        {label}
      </Button>
      <Button
        intent={intent}
        aria-label="More actions"
        onClick={() => setOpen((o) => !o)}
        className="rounded-l-none px-2 border-l border-[var(--uie-on-accent)]/25"
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1 z-50 min-w-[180px] py-1 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)]"
        >
          {menuItems.map((m) => (
            <EngineButton
              key={m.id}
              role="menuitem"
              onClick={() => {
                setOpen(false);
                m.onSelect();
              }}
              className="w-full text-left px-3 py-1.5 text-sm text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]"
            >
              {m.label}
            </EngineButton>
          ))}
        </div>
      )}
    </div>
  );
};

export const ButtonGroup: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => <div className={`inline-flex items-center [&>*:not(:first-child)]:-ml-px ${className}`}>{children}</div>;

export const ConfirmActionButton: React.FC<{
  label: string;
  confirmLabel?: string;
  mode?: 'two-click' | 'hold';
  holdMs?: number;
  onConfirm: () => void;
  intent?: ButtonIntent;
}> = ({ label, confirmLabel = 'Click again to confirm', mode = 'two-click', holdMs = 800, onConfirm, intent = 'danger' }) => {
  const [armed, setArmed] = useState(false);
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  if (mode === 'hold') {
    return (
      <Button
        intent={intent}
        variant={holding ? 'solid' : 'soft'}
        onPointerDown={() => {
          setHolding(true);
          timerRef.current = setTimeout(() => {
            setHolding(false);
            onConfirm();
          }, holdMs);
        }}
        onPointerUp={() => {
          setHolding(false);
          if (timerRef.current) clearTimeout(timerRef.current);
        }}
        onPointerLeave={() => {
          setHolding(false);
          if (timerRef.current) clearTimeout(timerRef.current);
        }}
      >
        {holding ? `Hold (${holdMs}ms)…` : label}
      </Button>
    );
  }

  return (
    <Button
      intent={intent}
      variant={armed ? 'solid' : 'soft'}
      onClick={() => {
        if (armed) {
          setArmed(false);
          if (timerRef.current) clearTimeout(timerRef.current);
          onConfirm();
        } else {
          setArmed(true);
          timerRef.current = setTimeout(() => setArmed(false), 3000);
        }
      }}
    >
      {armed ? confirmLabel : label}
    </Button>
  );
};

export const CopyButton: React.FC<{ value: string; label?: string }> = ({ value, label }) => {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="ghost"
      intent="neutral"
      size="xs"
      leftIcon={copied ? <Check className="w-3.5 h-3.5 text-[var(--uie-success)]" /> : <Copy className="w-3.5 h-3.5" />}
      onClick={() => {
        navigator.clipboard?.writeText?.(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? 'Copied' : label ?? 'Copy'}
    </Button>
  );
};
