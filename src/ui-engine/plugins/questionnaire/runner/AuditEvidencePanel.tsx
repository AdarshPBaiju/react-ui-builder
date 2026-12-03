import React from 'react';
import { AlertTriangle, CheckCircle2, FileWarning, ShieldAlert } from 'lucide-react';
import type { QuestionnaireScoreResult } from '../../../core/engines/questionnaire-engine/scoring-engine';
import type { QuestionnaireFollowUpPayload } from '../../../core/engines/questionnaire-engine/questionnaire-store';
import { Badge } from '../../../react/primitives/BadgeAvatar';

export interface AuditEvidencePanelProps {
  score: QuestionnaireScoreResult;
  followUps: Record<string, QuestionnaireFollowUpPayload>;
  onJumpToQuestion?: (sectionId: string, questionId: string) => void;
}

export const AuditEvidencePanel: React.FC<AuditEvidencePanelProps> = ({
  score,
  followUps,
  onJumpToQuestion,
}) => {
  return (
    <aside
      aria-label="Live compliance and evidence panel"
      className="rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-3.5 space-y-3 text-xs"
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--uie-border-subtle)]">
        <span className="font-bold text-[var(--uie-text-primary)]">Live Evaluation</span>
        {score.matchedBand ? (
          <Badge tone={score.matchedBand.tone}>{score.matchedBand.label}</Badge>
        ) : (
          <Badge tone={score.criticalAutoFail ? 'danger' : 'info'}>
            {score.percentage}%
          </Badge>
        )}
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between font-mono">
          <span className="text-[var(--uie-text-secondary)]">Composite Score</span>
          <span className="font-bold text-[var(--uie-text-primary)]">
            {score.totalEarned} / {score.totalMax} ({score.percentage}%)
          </span>
        </div>
        <div className="h-2 rounded-full bg-[var(--uie-bg-subtle)] overflow-hidden">
          <div
            style={{ transform: `scaleX(${Math.min(100, Math.max(0, score.percentage)) / 100})` }}
            className={`h-full origin-left transition-transform duration-200 ${
              score.criticalAutoFail || score.matchedBand?.tone === 'danger'
                ? 'bg-[var(--uie-danger)]'
                : score.matchedBand?.tone === 'warning'
                  ? 'bg-[var(--uie-warning)]'
                  : 'bg-[var(--uie-success)]'
            }`}
          />
        </div>
      </div>

      {score.criticalAutoFail && (
        <div
          role="alert"
          className="p-2 rounded-[var(--uie-radius-sm)] bg-[var(--uie-danger-soft)] text-[var(--uie-danger)] flex items-center gap-1.5 font-semibold"
        >
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>Critical Auto-Fail Triggered</span>
        </div>
      )}

      {score.dimensions.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
            Domain Sub-Scores
          </div>
          {score.dimensions.map((d) => (
            <div key={d.dimension} className="flex items-center justify-between gap-2">
              <span className="capitalize text-[var(--uie-text-secondary)]">{d.dimension}</span>
              <span className="font-mono font-semibold text-[var(--uie-text-primary)]">
                {d.percentage}%
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-1.5 pt-2 border-t border-[var(--uie-border-subtle)]">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
            Flagged Items & CAPA ({score.flaggedFailures.length})
          </span>
        </div>

        {score.flaggedFailures.length === 0 ? (
          <div className="text-[11px] text-[var(--uie-text-muted)] flex items-center gap-1.5 py-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--uie-success)]" />
            <span>No findings flagged</span>
          </div>
        ) : (
          <ul className="space-y-1.5">
            {score.flaggedFailures.map((f) => {
              const fu = followUps[f.questionId];
              const hasComment = Boolean(fu?.comment?.trim());
              const hasFiles = Boolean(fu?.files?.length);
              return (
                <li
                  key={f.questionId}
                  onClick={() => onJumpToQuestion?.(f.sectionId, f.questionId)}
                  className="p-2 rounded-[var(--uie-radius-sm)] border border-[var(--uie-warning)]/40 bg-[var(--uie-warning-soft)]/30 space-y-1 cursor-pointer hover:border-[var(--uie-accent-primary)]"
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="font-medium text-[var(--uie-text-primary)] line-clamp-2">
                      {f.prompt}
                    </span>
                    {f.spawnCapa && <Badge tone="danger">CAPA</Badge>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-[var(--uie-text-secondary)]">
                    <span className="inline-flex items-center gap-0.5 text-[var(--uie-warning)] font-semibold">
                      <AlertTriangle className="w-3 h-3" /> {f.answerLabel}
                    </span>
                    {f.requiresComment && (
                      <span className={hasComment ? 'text-[var(--uie-success)]' : 'text-[var(--uie-danger)]'}>
                        {hasComment ? 'Note attached ✓' : 'Root cause required'}
                      </span>
                    )}
                    {f.requiresEvidence && (
                      <span className={`inline-flex items-center gap-0.5 ${hasFiles ? 'text-[var(--uie-success)]' : 'text-[var(--uie-danger)]'}`}>
                        <FileWarning className="w-3 h-3" />
                        {hasFiles ? `${fu!.files!.length} file(s)` : 'Photo missing'}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
};
