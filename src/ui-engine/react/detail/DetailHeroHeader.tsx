import { useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Copy, Printer } from 'lucide-react';
import type { DetailSchema } from '../../core/schemas/detail.schema';
import type { PermissionContext } from '../../core/schemas/expression.types';
import { evaluateCondition } from '../../core/engines/rule-engine/expression';
import { evaluatePermission } from '../../core/engines/rule-engine/permissions';
import { Badge } from '../primitives/BadgeAvatar';
import { Button, EngineButton, IconButton } from '../primitives/Button';

export interface DetailHeroHeaderProps<TRecord = Record<string, unknown>> {
  schema: DetailSchema<TRecord>;
  record: TRecord & Record<string, unknown>;
  compact?: boolean;
  hideActions?: boolean;
  permCtx?: PermissionContext;
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrevRecord?: () => void;
  onNextRecord?: () => void;
  onTogglePrint?: () => void;
}

export function DetailHeroHeader<TRecord = Record<string, unknown>>({
  schema,
  record,
  compact = false,
  hideActions = false,
  permCtx,
  hasPrev,
  hasNext,
  onPrevRecord,
  onNextRecord,
  onTogglePrint,
}: DetailHeroHeaderProps<TRecord>) {
  const [copied, setCopied] = useState(false);
  const { hero } = schema;

  const title = String(record[hero.titleField] ?? 'Record');
  const subtitle = hero.subtitleField ? String(record[hero.subtitleField] ?? '') : '';
  const code = hero.codeField ? String(record[hero.codeField] ?? '') : '';
  const status = hero.statusField ? String(record[hero.statusField] ?? '') : '';
  const slaDue = hero.slaDueAtField ? String(record[hero.slaDueAtField] ?? '') : '';
  const avatarText = hero.avatarField ? String(record[hero.avatarField] ?? title.slice(0, 2)).toUpperCase() : title.slice(0, 2).toUpperCase();

  const visibleActions = (hero.actions ?? []).filter((act) => {
    if (act.permissions && permCtx && evaluatePermission(act.permissions, permCtx) === 'hidden') {
      return false;
    }
    if (act.visibleWhen) {
      return evaluateCondition(act.visibleWhen, { values: record, permissions: permCtx }, true);
    }
    return true;
  });

  return (
    <header
      data-hero-compact={compact ? 'true' : 'false'}
      className={`sticky top-0 z-10 border-b border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]/95 backdrop-blur-sm transition-[padding,background-color,border-color] duration-200 ${
        compact ? 'px-4 py-2' : 'px-5 py-4'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {!compact && (
            <span className="w-10 h-10 rounded-full bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-bold text-sm flex items-center justify-center shrink-0">
              {avatarText}
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1
                className={`font-bold text-[var(--uie-text-primary)] truncate ${
                  compact ? 'text-sm' : 'text-lg'
                }`}
              >
                {title}
              </h1>
              {code && (
                <EngineButton
                  aria-label={`Copy ${code}`}
                  onClick={() => {
                    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                      void navigator.clipboard.writeText(code);
                    }
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1200);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--uie-bg-subtle)] text-[11px] font-mono text-[var(--uie-text-secondary)] hover:text-[var(--uie-accent-primary)]"
                >
                  <span>{code}</span>
                  <Copy className="w-2.5 h-2.5" />
                  {copied && <span className="text-[var(--uie-success)]">Copied</span>}
                </EngineButton>
              )}
              {status && <Badge tone="primary">{status}</Badge>}
              {slaDue && !compact && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--uie-warning)] font-medium">
                  <Clock className="w-3 h-3" /> SLA: {slaDue}
                </span>
              )}
            </div>
            {subtitle && !compact && (
              <p className="text-xs text-[var(--uie-text-secondary)] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
        </div>

        {!hideActions && (
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {schema.enableRecordStepping && (
              <div className="inline-flex items-center gap-0.5 mr-1">
                <IconButton
                  ariaLabel="Previous record"
                  size="xs"
                  variant="outline"
                  intent="neutral"
                  disabled={!hasPrev}
                  icon={<ChevronLeft className="w-3.5 h-3.5" />}
                  onClick={onPrevRecord}
                />
                <IconButton
                  ariaLabel="Next record"
                  size="xs"
                  variant="outline"
                  intent="neutral"
                  disabled={!hasNext}
                  icon={<ChevronRight className="w-3.5 h-3.5" />}
                  onClick={onNextRecord}
                />
              </div>
            )}

            {onTogglePrint && (
              <IconButton
                ariaLabel="Toggle print layout"
                size="xs"
                variant="ghost"
                intent="neutral"
                icon={<Printer className="w-3.5 h-3.5" />}
                onClick={onTogglePrint}
              />
            )}

            {visibleActions.map((act) => (
              <Button
                key={act.id}
                size="xs"
                variant={act.tone === 'primary' ? 'solid' : 'outline'}
                intent={act.tone ?? 'neutral'}
                onClick={() => void act.onAction(record)}
              >
                {act.label}
              </Button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
