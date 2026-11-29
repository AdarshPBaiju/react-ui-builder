import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  QuestionnaireSchema,
  QuestionnaireScoringBand,
} from '../../../core/schemas/questionnaire.schema';
import { Button, IconButton } from '../../../react/primitives/Button';
import { EngineCheckbox, EngineInput } from '../../../react/primitives/EngineInput';
import { StyledSelect } from '../../../react/primitives/StyledSelect';

export interface ScoringBandsEditorProps {
  schema: QuestionnaireSchema;
  onChange: (next: QuestionnaireSchema) => void;
}

export const ScoringBandsEditor: React.FC<ScoringBandsEditorProps> = ({ schema, onChange }) => {
  const cfg = schema.scoringConfig ?? { mode: 'percentage', showLiveScoreToRespondent: true, bands: [] };

  const updateCfg = (patch: Partial<typeof cfg>) => {
    onChange({
      ...schema,
      scoringConfig: { ...cfg, ...patch },
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="p-4 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] space-y-3">
        <h3 className="text-sm font-bold text-[var(--uie-text-primary)]">
          Scoring Model & Visibility
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div>
            <label className="block text-xs font-semibold text-[var(--uie-text-secondary)] mb-1">
              Normalization Mode
            </label>
            <StyledSelect
              size="sm"
              ariaLabel="Scoring normalization mode"
              value={cfg.mode}
              options={[
                { value: 'percentage', label: 'Percentage (Auto N/A Reweight)' },
                { value: 'weighted-sections', label: 'Weighted Sections Average' },
                { value: 'sum', label: 'Raw Point Sum' },
                { value: 'none', label: 'Unscored (Survey Only)' },
              ]}
              onChange={(val) => updateCfg({ mode: val as typeof cfg.mode })}
            />
          </div>
          <div className="pt-4">
            <EngineCheckbox
              checked={Boolean(cfg.showLiveScoreToRespondent)}
              label="Show live compliance meter to respondent"
              onChange={(checked) => updateCfg({ showLiveScoreToRespondent: checked })}
            />
          </div>
        </div>
      </div>

      <div className="p-4 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--uie-text-primary)]">
            Outcome Bands & ERP Triggers
          </h3>
          <Button
            size="xs"
            variant="soft"
            intent="primary"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => {
              const nextBand: QuestionnaireScoringBand = {
                id: `band_${Date.now().toString(36)}`,
                label: 'New Band',
                minScore: 0,
                maxScore: 100,
                tone: 'info',
              };
              updateCfg({ bands: [...cfg.bands, nextBand] });
            }}
          >
            Add Band
          </Button>
        </div>

        <div className="space-y-2">
          {cfg.bands.map((band, idx) => (
            <div
              key={band.id}
              className="grid grid-cols-1 sm:grid-cols-[1.5fr_80px_80px_110px_1.2fr_32px] gap-2 items-center p-2 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)]"
            >
              <EngineInput
                size="xs"
                aria-label={`Band ${idx + 1} label`}
                value={band.label}
                onChange={(e) => {
                  const next = cfg.bands.map((b, i) =>
                    i === idx ? { ...b, label: e.target.value } : b
                  );
                  updateCfg({ bands: next });
                }}
              />
              <EngineInput
                size="xs"
                type="number"
                aria-label={`Band ${idx + 1} min score`}
                value={band.minScore}
                onChange={(e) => {
                  const next = cfg.bands.map((b, i) =>
                    i === idx ? { ...b, minScore: Number(e.target.value) || 0 } : b
                  );
                  updateCfg({ bands: next });
                }}
                className="font-mono"
              />
              <EngineInput
                size="xs"
                type="number"
                aria-label={`Band ${idx + 1} max score`}
                value={band.maxScore}
                onChange={(e) => {
                  const next = cfg.bands.map((b, i) =>
                    i === idx ? { ...b, maxScore: Number(e.target.value) || 0 } : b
                  );
                  updateCfg({ bands: next });
                }}
                className="font-mono"
              />
              <StyledSelect
                size="xs"
                ariaLabel={`Band ${idx + 1} tone`}
                value={band.tone}
                options={[
                  { value: 'success', label: 'Success' },
                  { value: 'warning', label: 'Warning' },
                  { value: 'danger', label: 'Danger' },
                  { value: 'info', label: 'Info' },
                ]}
                onChange={(val) => {
                  const next = cfg.bands.map((b, i) =>
                    i === idx ? { ...b, tone: val as QuestionnaireScoringBand['tone'] } : b
                  );
                  updateCfg({ bands: next });
                }}
              />
              <EngineInput
                size="xs"
                placeholder="ERP action hook ID"
                aria-label={`Band ${idx + 1} trigger action`}
                value={band.triggerActionId ?? ''}
                onChange={(e) => {
                  const next = cfg.bands.map((b, i) =>
                    i === idx ? { ...b, triggerActionId: e.target.value || undefined } : b
                  );
                  updateCfg({ bands: next });
                }}
              />
              <IconButton
                ariaLabel={`Delete band ${idx + 1}`}
                size="xs"
                variant="ghost"
                intent="danger"
                icon={<Trash2 className="w-3.5 h-3.5" />}
                onClick={() => updateCfg({ bands: cfg.bands.filter((_, i) => i !== idx) })}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
