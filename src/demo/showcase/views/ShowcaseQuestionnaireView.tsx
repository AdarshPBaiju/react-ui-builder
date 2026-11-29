import React, { useState } from 'react';
import { BarChart3, ClipboardCheck, Flame, PenTool, Sparkles } from 'lucide-react';
import {
  QuestionnaireAnalyticsDeck,
  QuestionnaireBuilder,
  QuestionnaireRunner,
} from '../../../ui-engine/plugins/questionnaire';
import type {
  QuestionnaireLayoutMode,
  QuestionnaireSchema,
} from '../../../ui-engine/core/schemas/questionnaire.schema';
import type { QuestionnaireSubmissionRecord } from '../../../ui-engine/core/engines/questionnaire-engine/analytics-aggregator';
import { Button, EngineButton } from '../../../ui-engine/react/primitives/Button';
import { useToast } from '../../../ui-engine/react/overlays/ToastCenter';
import {
  SHOWCASE_QUESTIONNAIRE,
  SHOWCASE_QUESTIONNAIRE_SUBMISSIONS,
} from '../showcase.data';

export const ShowcaseQuestionnaireView: React.FC = () => {
  const { pushToast } = useToast();
  const [tab, setTab] = useState<'runner' | 'builder' | 'analytics'>('runner');
  const [layoutMode, setLayoutMode] = useState<QuestionnaireLayoutMode>('audit-split');
  const [actorRole, setActorRole] = useState<'auditor' | 'reviewer' | 'director'>('auditor');
  const [runnerSeedKey, setRunnerSeedKey] = useState(0);
  const [initialAnswers, setInitialAnswers] = useState<Record<string, unknown>>({});
  const [schema, setSchema] = useState<QuestionnaireSchema>(SHOWCASE_QUESTIONNAIRE);
  const [submissions, setSubmissions] = useState<QuestionnaireSubmissionRecord[]>(
    SHOWCASE_QUESTIONNAIRE_SUBMISSIONS
  );

  const loadScenario = (kind: 'pass' | 'critical-fail') => {
    if (kind === 'pass') {
      setInitialAnswers({
        q_wards: ['icu', 'peds'],
        q_crash_cart: 'pass',
        q_team_enps: 9,
      });
      pushToast({ tone: 'success', title: 'Injected passing ward scenario' });
    } else {
      setInitialAnswers({
        q_wards: ['icu'],
        q_crash_cart: 'fail',
        q_team_enps: 4,
      });
      pushToast({
        tone: 'warning',
        title: 'Injected critical Crash-Cart Fail',
        description: 'Inspect live CAPA remediation trigger & Critical Auto-Fail alert.',
      });
    }
    setRunnerSeedKey((k) => k + 1);
  };

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <EngineButton
              aria-pressed={tab === 'runner'}
              onClick={() => setTab('runner')}
              className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${
                tab === 'runner'
                  ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-text-inverse)]'
                  : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" /> Audit Runner
            </EngineButton>
            <EngineButton
              aria-pressed={tab === 'builder'}
              onClick={() => setTab('builder')}
              className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${
                tab === 'builder'
                  ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-text-inverse)]'
                  : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" /> 4-Mode Builder Studio
            </EngineButton>
            <EngineButton
              aria-pressed={tab === 'analytics'}
              onClick={() => setTab('analytics')}
              className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${
                tab === 'analytics'
                  ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-text-inverse)]'
                  : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" /> Cohort Analytics Deck
            </EngineButton>
          </div>

          <span className="text-[var(--uie-text-muted)]">
            Scored compliance instruments with DAG branching, Loop Sections, CAPA triggers &amp; Attestation
          </span>
        </div>

        {tab === 'runner' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--uie-border-subtle)]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-[var(--uie-text-muted)]">Layout:</span>
              {(['audit-split', 'conversational', 'sectioned-stepper'] as QuestionnaireLayoutMode[]).map((lm) => (
                <EngineButton
                  key={lm}
                  onClick={() => setLayoutMode(lm)}
                  className={`px-2 py-0.5 rounded font-mono ${
                    layoutMode === lm
                      ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-bold'
                      : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
                  }`}
                >
                  {lm}
                </EngineButton>
              ))}
              <span className="font-semibold text-[var(--uie-text-muted)] ml-2">Actor:</span>
              {(['auditor', 'reviewer', 'director'] as const).map((r) => (
                <EngineButton
                  key={r}
                  onClick={() => setActorRole(r)}
                  className={`px-2 py-0.5 rounded font-mono ${
                    actorRole === r
                      ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-bold'
                      : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
                  }`}
                >
                  {r}
                </EngineButton>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="xs"
                variant="soft"
                intent="success"
                leftIcon={<Sparkles className="w-3 h-3" />}
                onClick={() => loadScenario('pass')}
              >
                Auto-Fill Passing Audit
              </Button>
              <Button
                size="xs"
                variant="soft"
                intent="danger"
                leftIcon={<Flame className="w-3 h-3" />}
                onClick={() => loadScenario('critical-fail')}
              >
                Simulate Critical Auto-Fail
              </Button>
            </div>
          </div>
        )}
      </div>

      {tab === 'runner' && (
        <QuestionnaireRunner
          key={runnerSeedKey}
          schema={schema}
          initialAnswers={initialAnswers}
          layoutOverride={layoutMode}
          currentRole={actorRole}
          subject={{ name: 'ICU Wing 4B', code: 'WARD-4B' }}
          onSubmit={(payload) => {
            setSubmissions((prev) => [
              ...prev,
              {
                id: `sub_${Date.now()}`,
                groupKey: 'ICU Wing',
                answers: payload.answers as Record<string, any>,
              },
            ]);
            pushToast({
              tone: payload.score.criticalAutoFail ? 'danger' : 'success',
              title: payload.score.criticalAutoFail ? 'Critical Auto-Fail Triggered' : 'Assessment submitted',
              description: `Score ${payload.score.percentage.toFixed(0)}% (${payload.score.matchedBand?.label ?? 'Recorded'}) synced to analytics deck.`,
            });
          }}
        />
      )}

      {tab === 'builder' && (
        <QuestionnaireBuilder
          initialSchema={schema}
          onChange={(next) => setSchema(next)}
        />
      )}

      {tab === 'analytics' && (
        <QuestionnaireAnalyticsDeck schema={schema} submissions={submissions} />
      )}
    </div>
  );
};
