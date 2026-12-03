import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, RotateCcw, Upload } from 'lucide-react';
import type {
  QuestionSchema,
  QuestionnaireLayoutMode,
  QuestionnaireSchema,
} from '../../../core/schemas/questionnaire.schema';
import {
  expandSectionsWithLoops,
  isQuestionVisible,
  resolveQuestionOptions,
} from '../../../core/engines/questionnaire-engine/branching-engine';
import { resolvePipedText } from '../../../core/engines/questionnaire-engine/piping-engine';
import {
  QuestionnaireStore,
  type QuestionnaireFollowUpPayload,
} from '../../../core/engines/questionnaire-engine/questionnaire-store';
import type { QuestionnaireScoreResult } from '../../../core/engines/questionnaire-engine/scoring-engine';
import { Badge } from '../../../react/primitives/BadgeAvatar';
import { Button, EngineButton, IconButton } from '../../../react/primitives/Button';
import { EngineInput, EngineTextarea } from '../../../react/primitives/EngineInput';
import { StyledSelect } from '../../../react/primitives/StyledSelect';
import { SignaturePadField } from '../../../react/fields/SignaturePadField';
import { AuditEvidencePanel } from './AuditEvidencePanel';
import { MultiActorRoleBar } from './MultiActorRoleBar';

export interface QuestionnaireRunnerProps {
  schema: QuestionnaireSchema;
  initialAnswers?: Record<string, unknown>;
  subject?: Record<string, unknown>;
  layoutOverride?: QuestionnaireLayoutMode;
  currentRole?: string;
  onSubmit?: (payload: {
    schemaId: string;
    version: number;
    answers: Record<string, unknown>;
    followUps: Record<string, QuestionnaireFollowUpPayload>;
    score: QuestionnaireScoreResult;
  }) => void;
}

const LAYOUT_OPTIONS: Array<{ value: QuestionnaireLayoutMode; label: string }> = [
  { value: 'audit-split', label: 'Audit Split' },
  { value: 'conversational', label: 'Conversational' },
  { value: 'sectioned-stepper', label: 'Section Stepper' },
  { value: 'compact-checklist', label: 'Compact Checklist' },
  { value: 'kiosk-touch', label: 'Kiosk Touch' },
];

export const QuestionnaireRunner: React.FC<QuestionnaireRunnerProps> = ({
  schema,
  initialAnswers,
  subject,
  layoutOverride,
  currentRole: initialActorRole = 'all',
  onSubmit,
}) => {
  const store = useMemo(
    () => new QuestionnaireStore(schema, initialAnswers, subject),
    // Recreate when schema ID/version switches explicitly
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [schema.id, schema.version]
  );

  // Sync live schema edits during Builder Preview without resetting answers
  React.useEffect(() => {
    store.updateSchema(schema);
  }, [schema, store]);

  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const [layoutMode, setLayoutMode] = useState<QuestionnaireLayoutMode>(
    layoutOverride ?? schema.defaultLayout ?? 'sectioned-stepper'
  );
  const [activeActorRole, setActiveActorRole] = useState<string>(initialActorRole);

  const allQuestionsById = useMemo(() => {
    const map: Record<string, QuestionSchema> = {};
    for (const sec of snap.schema.sections) {
      for (const q of sec.questions) map[q.id] = q;
    }
    return map;
  }, [snap.schema.sections]);

  const roles = useMemo(() => {
    const set = new Set<string>();
    for (const sec of snap.schema.sections) {
      if (sec.assignedRole) set.add(sec.assignedRole);
      for (const q of sec.questions) {
        if (q.assignedRole) set.add(q.assignedRole);
      }
    }
    return Array.from(set);
  }, [snap.schema.sections]);

  const expandedSections = useMemo(
    () => expandSectionsWithLoops(snap.schema, snap.answers, subject),
    [snap.schema, snap.answers, subject]
  );

  // Flatten visible items for conversational layout
  const flatItems = useMemo(() => {
    const items: Array<{
      secIdx: number;
      sectionId: string;
      sectionTitle: string;
      question: QuestionSchema;
      answerKey: string;
      loopItem?: { value: string; label: string };
    }> = [];
    expandedSections.forEach((exp, secIdx) => {
      if (activeActorRole !== 'all' && exp.section.assignedRole && exp.section.assignedRole !== activeActorRole) {
        return;
      }
      for (const q of exp.section.questions) {
        if (!isQuestionVisible(q, snap.answers, subject)) continue;
        if (activeActorRole !== 'all' && q.assignedRole && q.assignedRole !== activeActorRole) continue;
        if (activeActorRole !== 'all' && q.visibleToRoles && !q.visibleToRoles.includes(activeActorRole)) {
          continue;
        }
        items.push({
          secIdx,
          sectionId: exp.instanceId,
          sectionTitle: exp.title,
          question: q,
          answerKey: exp.loopItem ? `${q.id}__${exp.loopItem.value}` : q.id,
          loopItem: exp.loopItem,
        });
      }
    });
    return items;
  }, [expandedSections, activeActorRole, snap.answers, subject]);

  const showLiveScore = Boolean(snap.schema.scoringConfig?.showLiveScoreToRespondent);
  const isKiosk = layoutMode === 'kiosk-touch';
  const touchPad = isKiosk ? 'min-h-[56px] text-base px-4 py-3' : 'px-3 py-2 text-xs';

  const handleSubmit = () => {
    store.markSubmitted();
    onSubmit?.({
      schemaId: snap.schema.id,
      version: snap.schema.version,
      answers: snap.answers,
      followUps: snap.followUps,
      score: snap.score,
    });
  };

  const renderQuestionControl = (
    q: QuestionSchema,
    answerKey: string,
    loopItem?: { value: string; label: string }
  ) => {
    const promptText = resolvePipedText(q.prompt, {
      answers: snap.answers,
      questionsById: allQuestionsById,
      loopItem,
      subject,
    });
    const val = snap.answers[answerKey];
    const resolvedOpts = resolveQuestionOptions(q, allQuestionsById, snap.answers, subject);
    const fu = snap.followUps[answerKey] ?? {};

    const selectedOpt =
      typeof val === 'string' ? resolvedOpts.find((o) => o.value === val) : undefined;
    const needsComment = Boolean(selectedOpt?.requireFollowUp?.comment);
    const needsEvidence = Boolean(selectedOpt?.requireFollowUp?.evidenceFile);

    const renderBody = () => {
      switch (q.type) {
        case 'statement':
          return (
            <p className="text-xs text-[var(--uie-text-secondary)] leading-relaxed">
              {q.helpText || promptText}
            </p>
          );

        case 'single-choice':
        case 'audit-tristate': {
          return (
            <div className={q.type === 'audit-tristate' ? 'grid grid-cols-3 gap-2' : 'space-y-1.5'}>
              {resolvedOpts.map((opt, idx) => {
                const active = val === opt.value;
                return (
                  <EngineButton
                    key={opt.id}
                    aria-pressed={active}
                    onClick={() => {
                      store.setAnswer(answerKey, opt.value);
                      if (layoutMode === 'conversational' && !opt.requireFollowUp) {
                        const maxIdx = Math.max(0, flatItems.length - 1);
                        store.setCursor(
                          snap.activeSectionIdx,
                          Math.min(maxIdx, snap.activeQuestionIdx + 1)
                        );
                      }
                    }}
                    className={`w-full text-left rounded-[var(--uie-radius-md)] border transition-colors transition-shadow duration-150 flex items-center justify-between gap-2 ${touchPad} ${
                      active
                        ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                        : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)]/60 text-[var(--uie-text-primary)]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full border border-current inline-flex items-center justify-center text-[10px] font-mono shrink-0">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span>{opt.label}</span>
                    </span>
                    {opt.excludeFromDenominator && <Badge tone="neutral">N/A</Badge>}
                  </EngineButton>
                );
              })}
            </div>
          );
        }

        case 'multi-choice': {
          const selected = Array.isArray(val) ? (val as string[]) : [];
          return (
            <div className="space-y-1.5">
              {resolvedOpts.map((opt) => {
                const checked = selected.includes(opt.value);
                return (
                  <EngineButton
                    key={opt.id}
                    aria-pressed={checked}
                    onClick={() => {
                      if (opt.isExclusive) {
                        store.setAnswer(answerKey, checked ? [] : [opt.value]);
                        return;
                      }
                      const withoutExclusive = selected.filter(
                        (s) => !resolvedOpts.find((o) => o.value === s)?.isExclusive
                      );
                      const next = checked
                        ? withoutExclusive.filter((s) => s !== opt.value)
                        : [...withoutExclusive, opt.value];
                      store.setAnswer(answerKey, next);
                    }}
                    className={`w-full text-left rounded-[var(--uie-radius-md)] border transition-colors transition-shadow duration-150 flex items-center justify-between gap-2 ${touchPad} ${
                      checked
                        ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                        : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {opt.isExclusive && <Badge tone="neutral">Exclusive</Badge>}
                  </EngineButton>
                );
              })}
            </div>
          );
        }

        case 'likert':
        case 'semantic-diff': {
          const pts = q.likertConfig?.points ?? 5;
          const nums = Array.from({ length: pts }, (_, i) => i + 1);
          return (
            <div className="space-y-1.5">
              <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${pts}, minmax(0, 1fr))` }}>
                {nums.map((n) => {
                  const active = Number(val) === n;
                  return (
                    <EngineButton
                      key={n}
                      aria-pressed={active}
                      onClick={() => store.setAnswer(answerKey, n)}
                      className={`py-2 rounded-[var(--uie-radius-sm)] border font-mono font-bold transition-colors ${
                        isKiosk ? 'min-h-[56px] text-base' : 'text-xs'
                      } ${
                        active
                          ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                          : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)] text-[var(--uie-text-primary)]'
                      }`}
                    >
                      {n}
                    </EngineButton>
                  );
                })}
              </div>
              {(q.likertConfig?.leftAnchor || q.likertConfig?.rightAnchor) && (
                <div className="flex justify-between text-[11px] text-[var(--uie-text-muted)]">
                  <span>{q.likertConfig.leftAnchor}</span>
                  <span>{q.likertConfig.rightAnchor}</span>
                </div>
              )}
            </div>
          );
        }

        case 'nps': {
          const bucket =
            typeof val === 'number'
              ? val >= 9
                ? 'Promoter'
                : val >= 7
                  ? 'Passive'
                  : 'Detractor'
              : null;
          return (
            <div className="space-y-1.5">
              <div className="grid grid-cols-11 gap-1">
                {Array.from({ length: 11 }, (_, n) => {
                  const active = val === n;
                  return (
                    <EngineButton
                      key={n}
                      aria-pressed={active}
                      onClick={() => store.setAnswer(answerKey, n)}
                      className={`py-2 rounded-[var(--uie-radius-sm)] border font-mono text-xs font-bold ${
                        active
                          ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                          : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)]'
                      }`}
                    >
                      {n}
                    </EngineButton>
                  );
                })}
              </div>
              {bucket && (
                <Badge tone={bucket === 'Promoter' ? 'success' : bucket === 'Passive' ? 'warning' : 'danger'}>
                  {bucket}
                </Badge>
              )}
            </div>
          );
        }

        case 'ranking': {
          const currentOrder =
            Array.isArray(val) && val.length > 0
              ? (val as string[])
              : resolvedOpts.map((o) => o.value);
          const swap = (idx: number, delta: -1 | 1) => {
            const target = idx + delta;
            if (target < 0 || target >= currentOrder.length) return;
            const copy = [...currentOrder];
            [copy[idx], copy[target]] = [copy[target], copy[idx]];
            store.setAnswer(answerKey, copy);
          };
          return (
            <div className="space-y-1">
              {currentOrder.map((v, idx) => {
                const lbl = resolvedOpts.find((o) => o.value === v)?.label ?? v;
                return (
                  <div
                    key={v}
                    className="flex items-center justify-between px-3 py-1.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-xs"
                  >
                    <span className="font-medium text-[var(--uie-text-primary)]">
                      <span className="font-mono text-[var(--uie-text-muted)] mr-2">{idx + 1}.</span>
                      {lbl}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <IconButton
                        ariaLabel={`Move ${lbl} up`}
                        size="xs"
                        variant="ghost"
                        intent="neutral"
                        disabled={idx === 0}
                        icon={<ArrowUp className="w-3.5 h-3.5" />}
                        onClick={() => swap(idx, -1)}
                      />
                      <IconButton
                        ariaLabel={`Move ${lbl} down`}
                        size="xs"
                        variant="ghost"
                        intent="neutral"
                        disabled={idx === currentOrder.length - 1}
                        icon={<ArrowDown className="w-3.5 h-3.5" />}
                        onClick={() => swap(idx, 1)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }

        case 'constant-sum': {
          const allocations =
            val && typeof val === 'object' ? (val as Record<string, number>) : {};
          const target = q.constantSumTarget ?? 100;
          const total = resolvedOpts.reduce((s, o) => s + (Number(allocations[o.value]) || 0), 0);
          return (
            <div className="space-y-2">
              {resolvedOpts.map((opt) => (
                <div key={opt.id} className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[var(--uie-text-primary)] flex-1">{opt.label}</span>
                  <EngineInput
                    size="xs"
                    type="number"
                    aria-label={opt.label}
                    value={allocations[opt.value] ?? 0}
                    onChange={(e) =>
                      store.setAnswer(answerKey, {
                        ...allocations,
                        [opt.value]: Number(e.target.value) || 0,
                      })
                    }
                    className="w-24 font-mono text-right"
                  />
                </div>
              ))}
              <div className="flex items-center justify-between text-[11px] font-mono pt-1 border-t border-[var(--uie-border-subtle)]">
                <span>
                  Allocated: {total} / {target} {q.constantSumUnit ?? '%'}
                </span>
                <Badge tone={total === target ? 'success' : 'warning'}>
                  {total === target ? 'Balanced ✓' : `Remaining: ${target - total}`}
                </Badge>
              </div>
            </div>
          );
        }

        case 'matrix': {
          const mat = val && typeof val === 'object' ? (val as Record<string, string>) : {};
          const rows = q.matrixConfig?.rows ?? [];
          const cols = q.matrixConfig?.columns ?? [];
          return (
            <div className="overflow-x-auto rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)]">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-[var(--uie-bg-subtle)]">
                  <tr>
                    <th className="p-2 text-left">Item</th>
                    {cols.map((c) => (
                      <th key={c.id} className="p-2 text-center">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--uie-border-subtle)]">
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td className="p-2 font-medium text-[var(--uie-text-primary)]">{r.label}</td>
                      {cols.map((c) => (
                        <td key={c.id} className="p-2 text-center">
                          <EngineButton
                            aria-pressed={mat[r.id] === c.id}
                            aria-label={`${r.label} ${c.label}`}
                            onClick={() => store.setAnswer(answerKey, { ...mat, [r.id]: c.id })}
                            className={`w-5 h-5 rounded-full border inline-flex items-center justify-center ${
                              mat[r.id] === c.id
                                ? 'bg-[var(--uie-accent-primary)] border-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                                : 'border-[var(--uie-border-strong)]'
                            }`}
                          >
                            {mat[r.id] === c.id ? '✓' : ''}
                          </EngineButton>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        case 'hotspot-image': {
          const zones = q.hotspotConfig?.zones ?? [
            { id: 'z1', label: 'Zone A', xPct: 28, yPct: 35 },
            { id: 'z2', label: 'Zone B', xPct: 68, yPct: 58 },
          ];
          return (
            <div className="relative rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] h-44 overflow-hidden">
              {q.hotspotConfig?.imageUrl && (
                <img
                  src={q.hotspotConfig.imageUrl}
                  alt={promptText}
                  className="w-full h-full object-contain"
                />
              )}
              {zones.map((z) => {
                const active = val === z.id;
                return (
                  <EngineButton
                    key={z.id}
                    aria-pressed={active}
                    style={{ left: `${z.xPct}%`, top: `${z.yPct}%` }}
                    onClick={() => store.setAnswer(answerKey, z.id)}
                    className={`-translate-x-1/2 -translate-y-1/2 absolute px-2 py-0.5 rounded-full text-[11px] font-semibold border shadow-sm ${
                      active
                        ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] border-white'
                        : 'bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] border-[var(--uie-border-strong)]'
                    }`}
                  >
                    {z.label}
                  </EngineButton>
                );
              })}
            </div>
          );
        }

        case 'signature':
          return (
            <SignaturePadField
              field={{ kind: 'field', name: answerKey, type: 'signature', label: promptText }}
              path={answerKey}
              value={val}
              onChange={(nextVal) => store.setAnswer(answerKey, nextVal)}
              onBlur={() => {}}
              disabled={false}
              readOnly={false}
              hasError={false}
              inputId={`q-${answerKey}`}
            />
          );

        case 'long-text':
          return (
            <EngineTextarea
              rows={3}
              aria-label={promptText}
              value={typeof val === 'string' ? val : ''}
              onChange={(e) => store.setAnswer(answerKey, e.target.value)}
            />
          );

        case 'number':
        case 'currency':
          return (
            <EngineInput
              size="sm"
              type="number"
              aria-label={promptText}
              value={val === undefined || val === null ? '' : String(val)}
              onChange={(e) =>
                store.setAnswer(answerKey, e.target.value === '' ? '' : Number(e.target.value))
              }
            />
          );

        default:
          return (
            <EngineInput
              size="sm"
              type={q.type === 'date' ? 'date' : 'text'}
              aria-label={promptText}
              value={typeof val === 'string' ? val : ''}
              onChange={(e) => store.setAnswer(answerKey, e.target.value)}
            />
          );
      }
    };

    return (
      <div
        key={answerKey}
        className={`rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-3.5 space-y-2.5 ${
          layoutMode === 'compact-checklist' ? 'flex flex-col md:flex-row md:items-center md:justify-between md:gap-4 space-y-2 md:space-y-0' : ''
        }`}
      >
        <div className="space-y-0.5 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {q.code && (
              <span className="font-mono text-[10px] font-bold text-[var(--uie-text-muted)]">
                {q.code}
              </span>
            )}
            <span className={isKiosk ? 'text-base font-bold' : 'text-sm font-semibold text-[var(--uie-text-primary)]'}>
              {promptText}
            </span>
            {q.required && <span className="text-[var(--uie-danger)] font-bold">*</span>}
          </div>
          {q.helpText && q.type !== 'statement' && (
            <p className="text-xs text-[var(--uie-text-secondary)]">{q.helpText}</p>
          )}
        </div>

        <div className={layoutMode === 'compact-checklist' ? 'md:w-80 shrink-0' : ''}>{renderBody()}</div>

        {(needsComment || needsEvidence) && (
          <div className="pt-2 border-t border-[var(--uie-border-subtle)] space-y-2">
            {needsComment && (
              <EngineTextarea
                rows={2}
                aria-label={selectedOpt?.requireFollowUp?.commentLabel ?? 'Root cause comment'}
                placeholder={selectedOpt?.requireFollowUp?.commentLabel ?? 'Explain root cause / CAPA plan...'}
                value={fu.comment ?? ''}
                onChange={(e) => store.setFollowUp(answerKey, { comment: e.target.value })}
              />
            )}
            {needsEvidence && (
              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--uie-radius-sm)] border border-dashed border-[var(--uie-accent-primary)] text-xs font-medium text-[var(--uie-accent-primary)] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Attach Photo / Evidence ({fu.files?.length ?? 0} uploaded)</span>
                <input
                  type="file"
                  className="hidden"
                  multiple
                  onChange={(e) => {
                    const list = Array.from(e.target.files ?? []).map((f) => ({
                      name: f.name,
                      size: f.size,
                    }));
                    store.setFollowUp(answerKey, { files: [...(fu.files ?? []), ...list] });
                  }}
                />
              </label>
            )}
          </div>
        )}
      </div>
    );
  };

  if (snap.score.screenOutMessage) {
    return (
      <div
        role="alert"
        className="max-w-xl mx-auto p-6 rounded-[var(--uie-radius-lg)] border border-[var(--uie-warning)] bg-[var(--uie-warning-soft)]/40 text-center space-y-3"
      >
        <div className="text-base font-bold text-[var(--uie-text-primary)]">
          Screening Complete
        </div>
        <p className="text-sm text-[var(--uie-text-secondary)]">{snap.score.screenOutMessage}</p>
        <Button size="sm" variant="outline" onClick={() => store.undo()}>
          Go Back
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header Bar + Layout Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--uie-border-subtle)]">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-[var(--uie-text-primary)]">
              {snap.schema.title}
            </h3>
            <Badge tone={snap.schema.status === 'published' ? 'success' : 'neutral'}>
              v{snap.schema.version} · {snap.schema.status}
            </Badge>
          </div>
          {snap.schema.description && (
            <p className="text-xs text-[var(--uie-text-secondary)]">{snap.schema.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {snap.canUndo && (
            <Button
              size="xs"
              variant="ghost"
              intent="neutral"
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={() => store.undo()}
            >
              Undo
            </Button>
          )}
          {snap.schema.allowRespondentLayoutSwitch !== false && !layoutOverride && (
            <StyledSelect
              size="xs"
              ariaLabel="Respondent layout mode"
              value={layoutMode}
              options={LAYOUT_OPTIONS}
              onChange={(val) => setLayoutMode(val as QuestionnaireLayoutMode)}
            />
          )}
        </div>
      </div>

      <MultiActorRoleBar
        roles={roles}
        activeRole={activeActorRole}
        onSelectRole={setActiveActorRole}
        anonymityMode={snap.schema.anonymity?.mode}
      />

      {/* CONVERSATIONAL LAYOUT */}
      {layoutMode === 'conversational' && flatItems.length > 0 && (
        <div className="max-w-2xl mx-auto space-y-4 py-4">
          <div className="flex items-center justify-between text-xs text-[var(--uie-text-muted)]">
            <span>{flatItems[Math.min(snap.activeQuestionIdx, flatItems.length - 1)].sectionTitle}</span>
            <span className="font-mono">
              Question {Math.min(snap.activeQuestionIdx, flatItems.length - 1) + 1} / {flatItems.length}
            </span>
          </div>
          {(() => {
            const cur = flatItems[Math.min(snap.activeQuestionIdx, flatItems.length - 1)];
            return renderQuestionControl(cur.question, cur.answerKey, cur.loopItem);
          })()}
          <div className="flex items-center justify-between pt-2">
            <Button
              size="sm"
              variant="outline"
              disabled={snap.activeQuestionIdx <= 0}
              onClick={() => store.setCursor(snap.activeSectionIdx, snap.activeQuestionIdx - 1)}
            >
              Previous
            </Button>
            {snap.activeQuestionIdx >= flatItems.length - 1 ? (
              <Button size="sm" intent="primary" onClick={handleSubmit}>
                Submit Response
              </Button>
            ) : (
              <Button
                size="sm"
                intent="primary"
                onClick={() => store.setCursor(snap.activeSectionIdx, snap.activeQuestionIdx + 1)}
              >
                Next
              </Button>
            )}
          </div>
        </div>
      )}

      {/* SECTIONED STEPPER */}
      {layoutMode === 'sectioned-stepper' && expandedSections.length > 0 && (
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {expandedSections.map((sec, idx) => (
              <EngineButton
                key={sec.instanceId}
                onClick={() => store.setCursor(idx)}
                className={`px-3 py-1.5 rounded-[var(--uie-radius-pill)] text-xs font-semibold border ${
                  idx === snap.activeSectionIdx
                    ? 'bg-[var(--uie-accent-primary)] border-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                    : 'bg-[var(--uie-bg-surface)] border-[var(--uie-border-default)] text-[var(--uie-text-secondary)]'
                }`}
              >
                {idx + 1}. {sec.title}
              </EngineButton>
            ))}
          </div>
          {(() => {
            const sec = expandedSections[Math.min(snap.activeSectionIdx, expandedSections.length - 1)];
            return (
              <div className="space-y-3">
                {sec.section.questions
                  .filter((q) => isQuestionVisible(q, snap.answers, subject))
                  .map((q) =>
                    renderQuestionControl(
                      q,
                      sec.loopItem ? `${q.id}__${sec.loopItem.value}` : q.id,
                      sec.loopItem
                    )
                  )}
              </div>
            );
          })()}
          <div className="flex items-center justify-between pt-2">
            <Button
              size="sm"
              variant="outline"
              disabled={snap.activeSectionIdx <= 0}
              onClick={() => store.setCursor(snap.activeSectionIdx - 1)}
            >
              Prev Section
            </Button>
            {snap.activeSectionIdx >= expandedSections.length - 1 ? (
              <Button size="sm" intent="primary" onClick={handleSubmit}>
                Submit Response
              </Button>
            ) : (
              <Button
                size="sm"
                intent="primary"
                onClick={() => store.setCursor(snap.activeSectionIdx + 1)}
              >
                Next Section
              </Button>
            )}
          </div>
        </div>
      )}

      {/* AUDIT SPLIT / COMPACT CHECKLIST / KIOSK TOUCH */}
      {(layoutMode === 'audit-split' ||
        layoutMode === 'compact-checklist' ||
        layoutMode === 'kiosk-touch') && (
        <div
          className={
            layoutMode === 'audit-split'
              ? 'grid grid-cols-1 lg:grid-cols-[210px_minmax(0,1fr)_270px] gap-4 items-start'
              : 'max-w-3xl mx-auto space-y-4'
          }
        >
          {layoutMode === 'audit-split' && (
            <nav
              aria-label="Audit sections"
              className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-2 space-y-1 sticky top-2"
            >
              {expandedSections.map((sec, idx) => (
                <EngineButton
                  key={sec.instanceId}
                  onClick={() => store.setCursor(idx)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-[var(--uie-radius-sm)] text-xs font-medium flex items-center justify-between ${
                    idx === snap.activeSectionIdx
                      ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                      : 'text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                  }`}
                >
                  <span className="truncate">{sec.title}</span>
                  <span className="font-mono text-[10px]">{sec.section.questions.length}q</span>
                </EngineButton>
              ))}
            </nav>
          )}

          <div className="space-y-4">
            {expandedSections.map((exp) => (
              <section key={exp.instanceId} className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-[var(--uie-text-primary)]">{exp.title}</h4>
                  {exp.section.assignedRole && (
                    <Badge tone="neutral">{exp.section.assignedRole}</Badge>
                  )}
                </div>
                <div className="space-y-2.5">
                  {exp.section.questions
                    .filter((q) => {
                      if (!isQuestionVisible(q, snap.answers, subject)) return false;
                      if (
                        activeActorRole !== 'all' &&
                        q.assignedRole &&
                        q.assignedRole !== activeActorRole
                      ) {
                        return false;
                      }
                      return true;
                    })
                    .map((q) =>
                      renderQuestionControl(
                        q,
                        exp.loopItem ? `${q.id}__${exp.loopItem.value}` : q.id,
                        exp.loopItem
                      )
                    )}
                </div>
              </section>
            ))}

            <div className="flex items-center justify-end gap-2 pt-2">
              {snap.submitted && (
                <Badge tone="success">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Submitted
                  </span>
                </Badge>
              )}
              <Button size={isKiosk ? 'lg' : 'sm'} intent="primary" onClick={handleSubmit}>
                Submit Assessment
              </Button>
            </div>
          </div>

          {(layoutMode === 'audit-split' || showLiveScore) && (
            <AuditEvidencePanel score={snap.score} followUps={snap.followUps} />
          )}
        </div>
      )}
    </div>
  );
};
