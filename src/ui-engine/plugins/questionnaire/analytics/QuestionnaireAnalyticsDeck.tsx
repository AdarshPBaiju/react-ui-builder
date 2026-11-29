import React, { useMemo } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { QuestionnaireSchema } from '../../../core/schemas/questionnaire.schema';
import {
  aggregateQuestionnaireResponses,
  type QuestionnaireSubmissionRecord,
} from '../../../core/engines/questionnaire-engine/analytics-aggregator';
import { Badge } from '../../../react/primitives/BadgeAvatar';
import { ChartBlock } from '../../charts/ChartBlock';

export interface QuestionnaireAnalyticsDeckProps {
  schema: QuestionnaireSchema;
  submissions: QuestionnaireSubmissionRecord[];
}

export const QuestionnaireAnalyticsDeck: React.FC<QuestionnaireAnalyticsDeckProps> = ({
  schema,
  submissions,
}) => {
  const report = useMemo(
    () => aggregateQuestionnaireResponses(schema, submissions),
    [schema, submissions]
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]">
          <div className="text-[11px] font-semibold text-[var(--uie-text-muted)] uppercase">
            Total Responses
          </div>
          <div className="text-2xl font-bold font-mono text-[var(--uie-text-primary)] mt-1">
            {report.totalResponses}
          </div>
        </div>
        <div className="p-3.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]">
          <div className="text-[11px] font-semibold text-[var(--uie-text-muted)] uppercase">
            Average Score
          </div>
          <div className="text-2xl font-bold font-mono text-[var(--uie-accent-primary)] mt-1">
            {report.averageScorePercent}%
          </div>
        </div>
        <div className="p-3.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]">
          <div className="text-[11px] font-semibold text-[var(--uie-text-muted)] uppercase">
            Pass Rate
          </div>
          <div className="text-2xl font-bold font-mono text-[var(--uie-success)] mt-1">
            {report.passRatePercent}%
          </div>
        </div>
      </div>

      {report.groupBreakdowns.length > 0 && (
        <div className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--uie-text-secondary)]">
              Department / Cohort Breakdown
            </h4>
            {schema.anonymity?.minKAnonymity && (
              <Badge tone="info">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> k ≥ {schema.anonymity.minKAnonymity}
                </span>
              </Badge>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {report.groupBreakdowns.map((g) => (
              <div
                key={g.groupKey}
                className="flex items-center justify-between px-3 py-2 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)]"
              >
                <span className="font-medium text-[var(--uie-text-primary)]">
                  {g.groupKey} ({g.responseCount})
                </span>
                {g.suppressedForKAnonymity ? (
                  <Badge tone="warning">Suppressed (k-anonymity)</Badge>
                ) : (
                  <span className="font-mono font-bold text-[var(--uie-accent-primary)]">
                    {g.averagePercentage}%
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {report.questionStats
          .filter((q) => q.distribution.length > 0)
          .slice(0, 4)
          .map((q) => (
            <ChartBlock
              key={q.questionId}
              variant="bar"
              title={q.prompt}
              subtitle={`${q.responseCount} response(s)`}
              badge={q.enpsScore !== undefined ? `eNPS ${q.enpsScore}` : undefined}
              data={q.distribution.map((d) => ({
                id: d.optionValue,
                label: d.label,
                value: d.count,
              }))}
            />
          ))}
      </div>
    </div>
  );
};
