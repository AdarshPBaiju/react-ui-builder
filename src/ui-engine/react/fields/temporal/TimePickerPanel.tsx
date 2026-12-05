import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Clock, RotateCcw } from 'lucide-react';
import {
  fromMinutesOfDay,
  generateTimeSlots,
  parseFlexibleTime,
  toMinutesOfDay,
  type DayPeriodBucket,
  type TimeParts,
  type TimeSlotMeta,
  type TimeUiMode,
} from '../../../core/engines/temporal-engine/time-ux';
import { EngineButton } from '../../primitives/Button';
import { EngineInput } from '../../primitives/EngineInput';

export interface TimePickerPanelProps {
  value: string;
  onChange: (nextTime24: string) => void;
  timeFormat?: '12h' | '24h';
  uiMode?: TimeUiMode;
  allowedModes?: TimeUiMode[];
  allowModeSwitch?: boolean;
  minuteStep?: 1 | 5 | 10 | 15 | 30 | 60;
  quickPresets?: string[];
  nudgeMinutes?: number[];
  slots?: TimeSlotMeta[];
  enableSmartParse?: boolean;
  autoCloseOnComplete?: boolean;
  onDone?: () => void;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const DRUM_ROW_HEIGHT = 28;

function TimeDrumColumn({ label, values, value, onChange }: {
  label: string;
  values: number[];
  value: number;
  onChange: (next: number) => void;
}) {
  const id = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const settleTimer = useRef<number>(undefined);
  const selectedIndex = values.indexOf(value);
  const [centerIndex, setCenterIndex] = useState(selectedIndex);
  const commit = useRef(onChange);

  useLayoutEffect(() => { commit.current = onChange; }, [onChange]);
  useLayoutEffect(() => {
    window.clearTimeout(settleTimer.current);
    if (viewport.current) viewport.current.scrollTop = selectedIndex * DRUM_ROW_HEIGHT;
    setCenterIndex(selectedIndex);
    return () => window.clearTimeout(settleTimer.current);
  }, [selectedIndex]);

  const choose = (index: number) => {
    window.clearTimeout(settleTimer.current);
    if (viewport.current) viewport.current.scrollTop = index * DRUM_ROW_HEIGHT;
    setCenterIndex(index);
    if (index !== selectedIndex) commit.current(values[index]);
  };

  return (
    <div className="min-w-0 space-y-1">
      <span id={`${id}-label`} className="text-[10px] font-semibold text-[var(--uie-text-muted)]">{label}</span>
      <div className="relative rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-1 top-1/2 -translate-y-1/2 rounded border border-[var(--uie-accent-primary)]/35 bg-[var(--uie-accent-soft)]" style={{ height: DRUM_ROW_HEIGHT }} />
        <div
          ref={viewport}
          role="listbox"
          tabIndex={0}
          aria-labelledby={`${id}-label`}
          aria-activedescendant={`${id}-${centerIndex}`}
          className="relative snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-[inherit] [scrollbar-width:none] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]"
          style={{ height: DRUM_ROW_HEIGHT * 5, paddingBlock: DRUM_ROW_HEIGHT * 2 }}
          onScroll={(event) => {
            const index = Math.min(values.length - 1, Math.max(0, Math.round(event.currentTarget.scrollTop / DRUM_ROW_HEIGHT)));
            setCenterIndex(index);
            window.clearTimeout(settleTimer.current);
            if (index !== selectedIndex) {
              settleTimer.current = window.setTimeout(() => commit.current(values[index]), 120);
            }
          }}
          onKeyDown={(event) => {
            let nextIndex: number;
            switch (event.key) {
              case 'ArrowUp': nextIndex = centerIndex - 1; break;
              case 'ArrowDown': nextIndex = centerIndex + 1; break;
              case 'Home': nextIndex = 0; break;
              case 'End': nextIndex = values.length - 1; break;
              default: return;
            }
            event.preventDefault();
            choose(Math.min(values.length - 1, Math.max(0, nextIndex)));
          }}
        >
          {values.map((option, index) => (
            <EngineButton
              key={option}
              id={`${id}-${index}`}
              role="option"
              tabIndex={-1}
              aria-selected={index === centerIndex}
              onClick={() => {
                viewport.current?.focus({ preventScroll: true });
                choose(index);
              }}
              style={{ height: DRUM_ROW_HEIGHT }}
              className={`block w-full snap-center font-mono tabular-nums ${index === centerIndex
                ? 'text-sm font-bold text-[var(--uie-accent-primary)]'
                : 'text-xs text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)]'}`}
            >
              {pad2(option)}
            </EngineButton>
          ))}
        </div>
      </div>
    </div>
  );
}

function toParts(value: string): TimeParts {
  return parseFlexibleTime(value) ?? { hours: 9, minutes: 0, seconds: 0 };
}

function to24String(p: TimeParts): string {
  return `${pad2(p.hours)}:${pad2(p.minutes)}`;
}

const PERIOD_LABELS: Array<{ id: DayPeriodBucket; label: string }> = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'night', label: 'Night' },
];

/** Display formatting only; stored time values remain in 24-hour format. */
export function formatPickerTime(value: string, format: '12h' | '24h' = '24h'): string {
  const parts = toParts(value);
  if (format === '24h') return to24String(parts);
  return `${parts.hours % 12 || 12}:${String(parts.minutes).padStart(2, '0')} ${parts.hours >= 12 ? 'PM' : 'AM'}`;
}

export const TimePickerPanel: React.FC<TimePickerPanelProps> = ({
  value,
  onChange,
  timeFormat = '24h',
  uiMode: initialMode = 'hybrid-stepper',
  allowModeSwitch = true,
  allowedModes,
  minuteStep = 15,
  quickPresets = ['now', '09:00', '12:00', '14:00', '17:00', 'eod'],
  nudgeMinutes = [-15, 15, 30, 60],
  slots: customSlots,
  enableSmartParse = true,
  onDone,
  autoCloseOnComplete = true,
}) => {
  const allModes: TimeUiMode[] = ['hybrid-stepper', 'slot-grid', 'column-drum', 'radial-dial'];
  const validModes = [...new Set((allowedModes ?? allModes).filter((mode) => allModes.includes(mode)))];
  const availableModes = validModes.length ? validModes : [initialMode];
  const preferredMode = availableModes.includes(initialMode) ? initialMode : availableModes[0];
  const [selectedMode, setMode] = useState<TimeUiMode>(preferredMode);
  const mode = allowModeSwitch && availableModes.includes(selectedMode) ? selectedMode : preferredMode;
  useEffect(() => { setMode(initialMode); }, [initialMode]);
  const [activePeriod, setActivePeriod] = useState<DayPeriodBucket>('morning');
  const [smartDraft, setSmartDraft] = useState('');
  const [radialStep, setRadialStep] = useState<'hour' | 'minute'>('hour');

  const parsed = toParts(value);
  const is12h = timeFormat === '12h';
  const isPm = parsed.hours >= 12;
  const displayHour = is12h ? (parsed.hours % 12 === 0 ? 12 : parsed.hours % 12) : parsed.hours;

  const hours = is12h
    ? Array.from({ length: 12 }, (_, i) => i + 1)
    : Array.from({ length: 24 }, (_, i) => i);
  const allMinutes = Array.from({ length: 60 }, (_, i) => i);

  const generatedSlots = useMemo<Array<TimeSlotMeta & { period: DayPeriodBucket }>>(() => {
    if (customSlots && customSlots.length > 0) {
      return customSlots.map((s) => {
        const p = toParts(s.time);
        const period: DayPeriodBucket =
          p.hours >= 5 && p.hours < 12
            ? 'morning'
            : p.hours >= 12 && p.hours < 17
              ? 'afternoon'
              : p.hours >= 17 && p.hours < 21
                ? 'evening'
                : 'night';
        return { ...s, period };
      });
    }
    return generateTimeSlots({ stepMinutes: Math.max(5, minuteStep) }).map((s) => ({
      time: s.time,
      label: is12h ? s.display12h : s.display24h,
      period: s.period,
      status: 'available' as const,
    }));
  }, [customSlots, minuteStep, is12h]);

  const selectedParts = useRef(new Set<'hour' | 'minute'>());
  useEffect(() => { selectedParts.current.clear(); }, [mode]);
  const commitParts = (next: TimeParts, part?: 'hour' | 'minute' | 'complete') => {
    onChange(to24String(next));
    if (part && part !== 'complete') selectedParts.current.add(part);
    if (autoCloseOnComplete && (part === 'complete' || selectedParts.current.size === 2)) {
      selectedParts.current.clear();
      onDone?.();
    }
  };

  const setHourChoice = (chosen: number, trackCompletion = true) => {
    const hours = is12h ? chosen % 12 + (isPm ? 12 : 0) : chosen;
    commitParts({ ...parsed, hours }, trackCompletion ? 'hour' : undefined);
  };

  const toggleAmPm = (nextPm: boolean) => {
    if (nextPm === isPm) return;
    const nextH = nextPm ? (parsed.hours % 12) + 12 : parsed.hours % 12;
    commitParts({ ...parsed, hours: nextH });
  };

  const applyNudge = (deltaMin: number) => {
    const baseMin = toMinutesOfDay(parsed);
    commitParts(fromMinutesOfDay(baseMin + deltaMin));
  };

  const smartPreview = useMemo(
    () => (smartDraft.trim() ? parseFlexibleTime(smartDraft) : null),
    [smartDraft]
  );

  return (
    <div className="uie-time-picker space-y-3 text-xs tabular-nums" role="group" aria-label="Custom time selector">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-[var(--uie-text-secondary)] inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[var(--uie-accent-primary)]" />
          <span>Choose time ({formatPickerTime(value, timeFormat)})</span>
        </span>
        <div className="flex items-center gap-1">
          {is12h && (
            <div className="inline-flex rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] p-0.5 bg-[var(--uie-bg-subtle)]">
              <EngineButton
                aria-pressed={!isPm}
                onClick={() => toggleAmPm(false)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                  !isPm
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                    : 'text-[var(--uie-text-secondary)]'
                }`}
              >
                AM
              </EngineButton>
              <EngineButton
                aria-pressed={isPm}
                onClick={() => toggleAmPm(true)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                  isPm
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                    : 'text-[var(--uie-text-secondary)]'
                }`}
              >
                PM
              </EngineButton>
            </div>
          )}
          <EngineButton
            onClick={() => {
              const now = new Date();
              commitParts({ hours: now.getHours(), minutes: now.getMinutes(), seconds: 0 }, 'complete');
            }}
            className="px-2 py-0.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] hover:bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold text-[11px]"
          >
            Now
          </EngineButton>
          {onDone && (
            <EngineButton
              onClick={onDone}
              className="px-2.5 py-0.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-semibold"
            >
              Done
            </EngineButton>
          )}
        </div>
      </div>

      {/* Mode Switcher */}
      {allowModeSwitch && availableModes.length > 1 && (
        <div
          role="tablist"
          aria-label="Time picker view mode"
          style={{ gridTemplateColumns: `repeat(${availableModes.length}, minmax(0, 1fr))` }}
          className="grid gap-1 p-0.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]"
        >
          {(
            [
              ['hybrid-stepper', 'Grid'],
              ['slot-grid', 'Slots'],
              ['column-drum', 'Drum'],
              ['radial-dial', 'Dial'],
            ] as Array<[TimeUiMode, string]>
          ).filter(([id]) => availableModes.includes(id)).map(([id, label]) => (
            <EngineButton
              key={id}
              role="tab"
              aria-selected={mode === id}
              onClick={() => setMode(id)}
              className={`py-1 rounded text-[10px] font-semibold transition-colors ${
                mode === id
                  ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-accent-primary)] shadow-xs'
                  : 'text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)]'
              }`}
            >
              {label}
            </EngineButton>
          ))}
        </div>
      )}

      {/* Smart Shorthand Parse */}
      {enableSmartParse && (
        <div className="flex items-center gap-1.5">
          <EngineInput
            size="xs"
            type="text"
            aria-label="Quick time shorthand"
            placeholder="Type e.g. 2:30p, 1430, +45m, eod..."
            value={smartDraft}
            onChange={(e) => setSmartDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && smartPreview) {
                e.preventDefault();
                commitParts(smartPreview, 'complete');
                setSmartDraft('');
              }
            }}
            className="text-[11px]"
          />
          {smartPreview && (
            <EngineButton
              aria-label={`Apply parsed time ${to24String(smartPreview)}`}
              onClick={() => {
                commitParts(smartPreview, 'complete');
                setSmartDraft('');
              }}
              className="px-2 h-7 rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-mono text-[10px] font-bold shrink-0"
            >
              → {to24String(smartPreview)}
            </EngineButton>
          )}
        </div>
      )}

      {/* MODE 1: Hybrid Stepper (full 24h / 00..59 custom grids + quick presets + nudges) */}
      {mode === 'hybrid-stepper' && (
        <>
          <div className="uie-time-grid grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
                Hour
              </div>
              <div
                role="listbox"
                aria-label="Select hour"
                data-uie-scrollbar="micro"
                className="max-h-32 overflow-y-auto grid grid-cols-4 gap-1 p-1 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/50"
              >
                {hours.map((h) => {
                  const active = h === displayHour;
                  return (
                    <EngineButton
                      key={h}
                      aria-label={`Hour ${pad2(h)}`}
                      aria-selected={active}
                      onClick={() => setHourChoice(h)}
                      className={`py-1 rounded font-mono text-[11px] transition-colors ${
                        active
                          ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-bold shadow-xs'
                          : 'hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-primary)]'
                      }`}
                    >
                      {pad2(h)}
                    </EngineButton>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
                Minute
              </div>
              <div
                role="listbox"
                aria-label="Select minute"
                data-uie-scrollbar="micro"
                className="max-h-32 overflow-y-auto grid grid-cols-4 gap-1 p-1 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/50"
              >
                {allMinutes.map((m) => {
                  const active = m === parsed.minutes;
                  return (
                    <EngineButton
                      key={m}
                      aria-label={`Minute ${pad2(m)}`}
                      aria-selected={active}
                      onClick={() => commitParts({ ...parsed, minutes: m }, 'minute')}
                      className={`py-1 rounded font-mono text-[11px] transition-colors ${
                        active
                          ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-bold shadow-xs'
                          : 'hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-primary)]'
                      }`}
                    >
                      {pad2(m)}
                    </EngineButton>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Relative Nudges + Presets */}
          <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-[var(--uie-border-subtle)]">
            <div className="flex flex-wrap items-center gap-1">
              {nudgeMinutes.map((delta) => (
                <EngineButton
                  key={delta}
                  onClick={() => applyNudge(delta)}
                  className="px-1.5 py-0.5 rounded bg-[var(--uie-bg-subtle)] hover:bg-[var(--uie-accent-soft)] text-[var(--uie-text-secondary)] hover:text-[var(--uie-accent-primary)] font-mono text-[10px] font-semibold"
                >
                  {delta > 0 ? `+${delta}m` : `${delta}m`}
                </EngineButton>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {quickPresets.slice(0, 4).map((preset) => {
                const resolvedPreset = parseFlexibleTime(preset);
                if (!resolvedPreset) return null;
                const val24 = to24String(resolvedPreset);
                return (
                  <EngineButton
                    key={preset}
                    onClick={() => commitParts(resolvedPreset, 'complete')}
                    className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold ${
                      val24 === to24String(parsed)
                        ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                        : 'bg-[var(--uie-bg-subtle)] hover:bg-[var(--uie-accent-soft)] text-[var(--uie-text-secondary)]'
                    }`}
                  >
                    {['now', 'eod'].includes(preset.toLowerCase()) ? preset.toUpperCase() : formatPickerTime(val24, timeFormat)}
                  </EngineButton>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* MODE 2: Period-Grouped Slot Grid */}
      {mode === 'slot-grid' && (
        <div className="space-y-2">
          <div className="flex items-center gap-1">
            {PERIOD_LABELS.map((p) => (
              <EngineButton
                key={p.id}
                aria-pressed={activePeriod === p.id}
                onClick={() => setActivePeriod(p.id)}
                className={`flex-1 py-1 rounded text-[10px] font-semibold border ${
                  activePeriod === p.id
                    ? 'bg-[var(--uie-accent-soft)] border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)]'
                    : 'bg-[var(--uie-bg-subtle)] border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)]'
                }`}
              >
                {p.label}
              </EngineButton>
            ))}
          </div>
          <div
            data-uie-scrollbar="micro"
            className="max-h-40 overflow-y-auto grid grid-cols-3 gap-1.5 p-1"
          >
            {generatedSlots
              .filter((s) => s.period === activePeriod)
              .map((slot) => {
                const disabledSlot = slot.status === 'booked' || slot.status === 'disabled';
                const selected = slot.time === to24String(parsed);
                return (
                  <EngineButton
                    key={slot.time}
                    disabled={disabledSlot}
                    title={slot.reason}
                    onClick={() => commitParts(toParts(slot.time), 'complete')}
                    className={`py-1.5 px-2 rounded-[var(--uie-radius-sm)] border font-mono text-[11px] transition-colors ${
                      selected
                        ? 'bg-[var(--uie-accent-primary)] border-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-bold'
                        : disabledSlot
                          ? 'bg-[var(--uie-bg-subtle)] border-[var(--uie-border-subtle)] text-[var(--uie-text-muted)] line-through opacity-50'
                          : 'bg-[var(--uie-bg-surface)] border-[var(--uie-border-default)] hover:border-[var(--uie-accent-primary)] text-[var(--uie-text-primary)]'
                    }`}
                  >
                    {slot.label ?? slot.time}
                  </EngineButton>
                );
              })}
          </div>
        </div>
      )}

      {mode === 'column-drum' && (
        <div className="grid grid-cols-2 gap-2">
          <TimeDrumColumn label="Hour" values={hours} value={displayHour} onChange={(hour) => setHourChoice(hour)} />
          <TimeDrumColumn label="Minute" values={allMinutes} value={parsed.minutes} onChange={(minutes) => commitParts({ ...parsed, minutes }, 'minute')} />
        </div>
      )}
      {/* MODE 4: Radial Clock Dial */}
      {mode === 'radial-dial' && (
        <div className="space-y-2 flex flex-col items-center">
          <div className="flex items-center gap-2 text-[11px]">
            <EngineButton
              onClick={() => setRadialStep('hour')}
              className={`px-2 py-0.5 rounded font-mono font-bold ${
                radialStep === 'hour'
                  ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
                  : 'text-[var(--uie-text-secondary)]'
              }`}
            >
              {pad2(displayHour)}h
            </EngineButton>
            <span>:</span>
            <EngineButton
              onClick={() => setRadialStep('minute')}
              className={`px-2 py-0.5 rounded font-mono font-bold ${
                radialStep === 'minute'
                  ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
                  : 'text-[var(--uie-text-secondary)]'
              }`}
            >
              {pad2(parsed.minutes)}m
            </EngineButton>
            <EngineButton
              aria-label="Reset clock to 09:00"
              onClick={() => commitParts({ hours: 9, minutes: 0, seconds: 0 })}
              className="p-1 rounded hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-muted)]"
            >
              <RotateCcw className="w-3 h-3" />
            </EngineButton>
          </div>

          <div className="relative w-44 h-44 rounded-full border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)]/60">
            <div className="absolute left-1/2 top-1/2 w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--uie-accent-primary)]" />
            {(radialStep === 'hour'
              ? Array.from({ length: 12 }, (_, i) => i + 1)
              : Array.from({ length: 12 }, (_, i) => i * 5)
            ).map((num, idx) => {
              const angle = ((idx + 1) / 12) * Math.PI * 2 - Math.PI / 2;
              const radius = 68;
              const x = 88 + Math.cos(angle) * radius;
              const y = 88 + Math.sin(angle) * radius;
              const val = radialStep === 'hour' ? (num === 12 ? 0 : num) : num;
              const isSelected =
                radialStep === 'hour'
                  ? (displayHour % 12 === 0 ? 0 : displayHour % 12) === val
                  : parsed.minutes === val;
              return (
                <EngineButton
                  key={num}
                  style={{ left: `${x - 14}px`, top: `${y - 14}px` }}
                  onClick={() => {
                    if (radialStep === 'hour') {
                      setHourChoice(num);
                      setRadialStep('minute');
                    } else {
                      commitParts({ ...parsed, minutes: val }, 'minute');
                    }
                  }}
                  className={`absolute w-7 h-7 rounded-full font-mono text-[11px] flex items-center justify-center transition-colors ${
                    isSelected
                      ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-bold shadow-sm'
                      : 'text-[var(--uie-text-primary)] hover:bg-[var(--uie-accent-soft)]'
                  }`}
                >
                  {pad2(num)}
                </EngineButton>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
