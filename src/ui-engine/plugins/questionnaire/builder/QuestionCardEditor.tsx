import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Settings2, Trash2 } from 'lucide-react';
import type {
  QuestionOptionSchema,
  QuestionSchema,
  QuestionType,
} from '../../../core/schemas/questionnaire.schema';
import { Badge } from '../../../react/primitives/BadgeAvatar';
import { Button, EngineButton, IconButton } from '../../../react/primitives/Button';
import { EngineInput } from '../../../react/primitives/EngineInput';
import { StyledSelect } from '../../../react/primitives/StyledSelect';

export interface QuestionCardEditorProps {
  index: number;
  question: QuestionSchema;
  expanded: boolean;
  onToggleExpand: () => void;
  onChange: (next: QuestionSchema) => void;
  onOpenSettings: () => void;
  onDelete: () => void;
}

const QUESTION_TYPE_OPTIONS: Array<{ value: QuestionType; label: string }> = [
  { value: 'single-choice', label: 'Single Choice' },
  { value: 'multi-choice', label: 'Multi Choice' },
  { value: 'audit-tristate', label: 'Audit Tri-State (Pass/Fail/N/A)' },
  { value: 'likert', label: 'Likert Scale' },
  { value: 'semantic-diff', label: 'Semantic Differential' },
  { value: 'matrix', label: 'Matrix Grid' },
  { value: 'ranking', label: 'Drag/Reorder Rank' },
  { value: 'constant-sum', label: 'Constant Sum' },
  { value: 'nps', label: 'NPS (0–10)' },
  { value: 'hotspot-image', label: 'Image Hotspot' },
  { value: 'short-text', label: 'Short Text' },
  { value: 'long-text', label: 'Long Text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'signature', label: 'Signature Sign-Off' },
  { value: 'statement', label: 'Statement' },
];

const CHOICE_TYPES = new Set<QuestionType>([
  'single-choice',
  'multi-choice',
  'audit-tristate',
  'ranking',
  'constant-sum',
]);

export const QuestionCardEditor: React.FC<QuestionCardEditorProps> = ({
  index,
  question,
  expanded,
  onToggleExpand,
  onChange,
  onOpenSettings,
  onDelete,
}) => {
  const [bulkMode, setBulkMode] = useState(false);

  const hasChoices = CHOICE_TYPES.has(question.type);
  const options = question.options ?? [];

  const handleBulkPaste = (raw: string) => {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length <= 1) return false;
    const parsed: QuestionOptionSchema[] = lines.map((line, i) => {
      const [labelPart, weightPart] = line.split('\t');
      const label = (labelPart ?? line).trim();
      const weight = weightPart !== undefined ? Number(weightPart) : undefined;
      return {
        id: `opt_${Date.now().toString(36)}_${i}`,
        value: label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `opt_${i + 1}`,
        label,
        weight: Number.isFinite(weight) ? weight : undefined,
      };
    });
    onChange({ ...question, options: [...options, ...parsed] });
    return true;
  };

  if (!expanded) {
    return (
      <div className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-3.5 py-2.5 flex items-center justify-between gap-2 hover:border-[var(--uie-accent-primary)]/60 transition-colors">
        <EngineButton
          onClick={onToggleExpand}
          className="flex-1 min-w-0 flex items-center gap-2 text-left"
        >
          <ChevronRight className="w-4 h-4 text-[var(--uie-text-muted)] shrink-0" />
          <span className="font-mono text-[11px] font-bold text-[var(--uie-accent-primary)] shrink-0">
            Q{index + 1}
          </span>
          <span className="text-xs font-semibold text-[var(--uie-text-primary)] truncate">
            {question.prompt || 'Untitled question'}
          </span>
        </EngineButton>
        <div className="flex items-center gap-1.5 shrink-0">
          <Badge tone="neutral">{question.type}</Badge>
          {question.scoring?.enabled && (
            <Badge tone="info">{question.scoring.maxPoints ?? 0} pts</Badge>
          )}
          {question.visibleWhen && <Badge tone="warning">Logic</Badge>}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[var(--uie-radius-md)] border-2 border-[var(--uie-accent-primary)]/60 bg-[var(--uie-bg-surface)] p-4 space-y-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconButton
            ariaLabel="Collapse question card"
            size="xs"
            variant="ghost"
            intent="neutral"
            icon={<ChevronDown className="w-4 h-4" />}
            onClick={onToggleExpand}
          />
          <span className="font-mono text-xs font-bold text-[var(--uie-accent-primary)]">
            Q{index + 1}
          </span>
          {question.bankLinked && <Badge tone="info">Bank Linked</Badge>}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="w-52">
            <StyledSelect
              size="xs"
              ariaLabel={`Question ${index + 1} type`}
              value={question.type}
              options={QUESTION_TYPE_OPTIONS}
              onChange={(val) => onChange({ ...question, type: val as QuestionType })}
            />
          </div>
          <Button
            size="xs"
            variant="outline"
            intent="neutral"
            leftIcon={<Settings2 className="w-3.5 h-3.5" />}
            onClick={onOpenSettings}
          >
            Logic & Role
          </Button>
          <IconButton
            ariaLabel={`Delete question ${index + 1}`}
            size="xs"
            variant="ghost"
            intent="danger"
            icon={<Trash2 className="w-3.5 h-3.5" />}
            onClick={onDelete}
          />
        </div>
      </div>

      {/* Inline Prompt & Help */}
      <div className="space-y-2">
        <EngineInput
          size="sm"
          type="text"
          aria-label={`Question ${index + 1} prompt`}
          placeholder="Enter question prompt (supports {{piping}} tokens)..."
          value={question.prompt}
          onChange={(e) => onChange({ ...question, prompt: e.target.value })}
          className="font-medium"
        />
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <EngineButton
            aria-pressed={Boolean(question.required)}
            onClick={() => onChange({ ...question, required: !question.required })}
            className={`px-2 py-0.5 rounded-[var(--uie-radius-pill)] border font-semibold ${
              question.required
                ? 'bg-[var(--uie-accent-soft)] border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)]'
                : 'border-[var(--uie-border-subtle)] text-[var(--uie-text-muted)]'
            }`}
          >
            Required
          </EngineButton>
          <EngineButton
            aria-pressed={Boolean(question.scoring?.enabled)}
            onClick={() =>
              onChange({
                ...question,
                scoring: {
                  ...question.scoring,
                  enabled: !question.scoring?.enabled,
                  maxPoints: question.scoring?.maxPoints ?? 10,
                },
              })
            }
            className={`px-2 py-0.5 rounded-[var(--uie-radius-pill)] border font-semibold ${
              question.scoring?.enabled
                ? 'bg-[var(--uie-accent-soft)] border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)]'
                : 'border-[var(--uie-border-subtle)] text-[var(--uie-text-muted)]'
            }`}
          >
            Scored ({question.scoring?.maxPoints ?? 0} pts)
          </EngineButton>
          {hasChoices && (
            <EngineButton
              onClick={() => setBulkMode((p) => !p)}
              className="px-2 py-0.5 rounded-[var(--uie-radius-pill)] border border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)] hover:border-[var(--uie-accent-primary)] font-semibold"
            >
              {bulkMode ? 'Close Bulk Split' : 'Bulk Paste Options'}
            </EngineButton>
          )}
        </div>
      </div>

      {/* Bulk Paste Helper */}
      {bulkMode && hasChoices && (
        <div className="p-2.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] space-y-1.5 text-xs">
          <div className="text-[11px] font-semibold text-[var(--uie-text-secondary)]">
            Paste multi-line choices (`Label` or `Label[TAB]Weight`)
          </div>
          <EngineInput
            size="xs"
            type="text"
            aria-label="Paste bulk choices"
            placeholder="Paste multi-line list here..."
            value=""
            onPaste={(e) => {
              const txt = e.clipboardData?.getData('text') ?? '';
              if (handleBulkPaste(txt)) {
                e.preventDefault();
                setBulkMode(false);
              }
            }}
            onChange={() => {}}
          />
        </div>
      )}

      {/* Inline Option Editor */}
      {hasChoices && (
        <div className="space-y-1.5 pt-1 border-t border-[var(--uie-border-subtle)]">
          {options.map((opt, oIdx) => (
            <div key={opt.id} className="flex flex-wrap items-center gap-1.5">
              <EngineInput
                size="xs"
                type="text"
                aria-label={`Option ${oIdx + 1} label`}
                value={opt.label}
                onPaste={(e) => {
                  const txt = e.clipboardData?.getData('text') ?? '';
                  if (txt.includes('\n') && handleBulkPaste(txt)) {
                    e.preventDefault();
                  }
                }}
                onChange={(e) => {
                  const next = options.map((o, i) =>
                    i === oIdx ? { ...o, label: e.target.value } : o
                  );
                  onChange({ ...question, options: next });
                }}
                className="flex-1 min-w-[140px]"
              />
              <EngineInput
                size="xs"
                type="number"
                aria-label={`Option ${oIdx + 1} weight`}
                placeholder="Pts"
                value={opt.weight ?? ''}
                onChange={(e) => {
                  const next = options.map((o, i) =>
                    i === oIdx
                      ? { ...o, weight: e.target.value === '' ? undefined : Number(e.target.value) }
                      : o
                  );
                  onChange({ ...question, options: next });
                }}
                className="w-16 font-mono text-right"
              />
              <EngineButton
                aria-pressed={Boolean(opt.excludeFromDenominator)}
                onClick={() => {
                  const next = options.map((o, i) =>
                    i === oIdx ? { ...o, excludeFromDenominator: !o.excludeFromDenominator } : o
                  );
                  onChange({ ...question, options: next });
                }}
                className={`px-1.5 py-1 rounded text-[10px] font-semibold border ${
                  opt.excludeFromDenominator
                    ? 'bg-[var(--uie-info-soft)] border-[var(--uie-info)] text-[var(--uie-info)]'
                    : 'border-[var(--uie-border-subtle)] text-[var(--uie-text-muted)]'
                }`}
              >
                N/A
              </EngineButton>
              <EngineButton
                aria-pressed={Boolean(opt.triggers?.spawnCapa)}
                onClick={() => {
                  const next = options.map((o, i) =>
                    i === oIdx
                      ? {
                          ...o,
                          triggers: { ...o.triggers, spawnCapa: !o.triggers?.spawnCapa },
                        }
                      : o
                  );
                  onChange({ ...question, options: next });
                }}
                className={`px-1.5 py-1 rounded text-[10px] font-semibold border ${
                  opt.triggers?.spawnCapa
                    ? 'bg-[var(--uie-danger-soft)] border-[var(--uie-danger)] text-[var(--uie-danger)]'
                    : 'border-[var(--uie-border-subtle)] text-[var(--uie-text-muted)]'
                }`}
              >
                CAPA
              </EngineButton>
              <IconButton
                ariaLabel={`Remove option ${oIdx + 1}`}
                size="xs"
                variant="ghost"
                intent="danger"
                icon={<Trash2 className="w-3 h-3" />}
                onClick={() =>
                  onChange({
                    ...question,
                    options: options.filter((_, i) => i !== oIdx),
                  })
                }
              />
            </div>
          ))}

          <Button
            size="xs"
            variant="ghost"
            intent="primary"
            leftIcon={<Plus className="w-3 h-3" />}
            onClick={() =>
              onChange({
                ...question,
                options: [
                  ...options,
                  {
                    id: `opt_${Date.now().toString(36)}_${options.length}`,
                    value: `opt_${options.length + 1}`,
                    label: `Choice ${options.length + 1}`,
                    weight: 0,
                  },
                ],
              })
            }
          >
            Add Option
          </Button>
        </div>
      )}
    </div>
  );
};
