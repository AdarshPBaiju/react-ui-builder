import type {
  QuestionSchema,
  QuestionnaireSchema,
  QuestionnaireScoringBand,
} from '../../schemas/questionnaire.schema';
import { expandSectionsWithLoops, isQuestionVisible } from './branching-engine';

export interface FlaggedFailureItem {
  questionId: string;
  sectionId: string;
  prompt: string;
  answerLabel: string;
  spawnCapa: boolean;
  criticalAutoFail: boolean;
  requiresEvidence: boolean;
  requiresComment: boolean;
}

export interface QuestionnaireOutcomeEvent {
  type: 'band-trigger' | 'spawn-capa' | 'critical-fail' | 'screen-out';
  actionId?: string;
  questionId?: string;
  message: string;
}

export interface DimensionScoreBreakdown {
  dimension: string;
  earned: number;
  max: number;
  percentage: number;
}

export interface SectionScoreBreakdown {
  sectionId: string;
  title: string;
  earned: number;
  max: number;
  percentage: number;
  weightPercent: number;
}

export interface QuestionnaireScoreResult {
  totalEarned: number;
  totalMax: number;
  percentage: number;
  criticalAutoFail: boolean;
  screenOutMessage: string | null;
  matchedBand: QuestionnaireScoringBand | null;
  sectionScores: SectionScoreBreakdown[];
  dimensions: DimensionScoreBreakdown[];
  flaggedFailures: FlaggedFailureItem[];
  outcomeEvents: QuestionnaireOutcomeEvent[];
}

export function scoreSingleQuestion(
  q: QuestionSchema,
  rawAnswer: unknown
): { earned: number; max: number; excludedFromDenom: boolean } {
  if (!q.scoring?.enabled) return { earned: 0, max: 0, excludedFromDenom: true };

  // Choice / Audit-tristate
  if (q.options && q.options.length > 0) {
    const selectedVals = Array.isArray(rawAnswer)
      ? rawAnswer.map(String)
      : rawAnswer !== undefined && rawAnswer !== null && rawAnswer !== ''
        ? [String(rawAnswer)]
        : [];
    const selectedOpts = selectedVals
      .map((v) => q.options!.find((o) => o.value === v))
      .filter((o): o is NonNullable<typeof o> => Boolean(o));

    if (selectedOpts.some((o) => o.excludeFromDenominator)) {
      return { earned: 0, max: 0, excludedFromDenom: true };
    }

    const explicitMax =
      q.scoring.maxPoints ??
      (q.type === 'multi-choice'
        ? q.options.reduce((s, o) => s + Math.max(0, o.weight ?? 0), 0)
        : Math.max(0, ...q.options.map((o) => o.weight ?? 0)));

    const earned = selectedOpts.reduce((s, o) => s + (o.weight ?? 0), 0);
    return { earned, max: explicitMax, excludedFromDenom: false };
  }

  // Likert / Rating / Slider / NPS
  const maxDefault =
    q.type === 'nps' ? 10 : q.type === 'likert' ? q.likertConfig?.points ?? 5 : q.sliderConfig?.max ?? 5;
  const maxPts = q.scoring.maxPoints ?? maxDefault;
  const num = typeof rawAnswer === 'number' ? rawAnswer : Number(rawAnswer);
  if (rawAnswer === undefined || rawAnswer === null || rawAnswer === '' || !Number.isFinite(num)) {
    return { earned: 0, max: maxPts, excludedFromDenom: false };
  }

  if (q.scoring.reverseScored) {
    const reversed = Math.max(0, maxPts - num + (q.type === 'likert' ? 1 : 0));
    return { earned: reversed, max: maxPts, excludedFromDenom: false };
  }

  return { earned: Math.min(maxPts, Math.max(0, num)), max: maxPts, excludedFromDenom: false };
}

/**
 * Deterministic multi-dimension scoring engine with N/A reweighting,
 * Critical Auto-Fail gates, Section weights, and typed ERP OutcomeEvents.
 */
export function evaluateQuestionnaireScore(
  schema: QuestionnaireSchema,
  answers: Record<string, unknown>,
  subject?: Record<string, unknown>
): QuestionnaireScoreResult {
  const expanded = expandSectionsWithLoops(schema, answers, subject);
  const dimAcc = new Map<string, { earned: number; max: number }>();
  const sectionScores: SectionScoreBreakdown[] = [];
  const flaggedFailures: FlaggedFailureItem[] = [];
  const outcomeEvents: QuestionnaireOutcomeEvent[] = [];

  let totalEarned = 0;
  let totalMax = 0;
  let criticalAutoFail = false;
  let screenOutMessage: string | null = null;

  for (const exp of expanded) {
    let secEarned = 0;
    let secMax = 0;

    for (const q of exp.section.questions) {
      if (!isQuestionVisible(q, answers, subject)) continue;
      const ansKey = exp.loopItem ? `${q.id}__${exp.loopItem.value}` : q.id;
      const rawAns = answers[ansKey] ?? answers[q.id];

      const res = scoreSingleQuestion(q, rawAns);
      if (!res.excludedFromDenom) {
        secEarned += res.earned;
        secMax += res.max;
        totalEarned += res.earned;
        totalMax += res.max;

        for (const dim of q.scoring?.dimensions ?? []) {
          const cur = dimAcc.get(dim) ?? { earned: 0, max: 0 };
          cur.earned += res.earned;
          cur.max += res.max;
          dimAcc.set(dim, cur);
        }
      }

      // Check option triggers & follow-up failures
      if (q.options && rawAns !== undefined && rawAns !== null) {
        const vals = Array.isArray(rawAns) ? rawAns.map(String) : [String(rawAns)];
        for (const v of vals) {
          const opt = q.options.find((o) => o.value === v);
          if (!opt) continue;
          if (opt.triggers?.screenOutMessage && !screenOutMessage) {
            screenOutMessage = opt.triggers.screenOutMessage;
            outcomeEvents.push({
              type: 'screen-out',
              questionId: q.id,
              message: opt.triggers.screenOutMessage,
            });
          }
          if (opt.triggers?.criticalAutoFail) {
            criticalAutoFail = true;
            outcomeEvents.push({
              type: 'critical-fail',
              questionId: q.id,
              message: `Critical auto-fail triggered on "${q.prompt}" (${opt.label})`,
            });
          }
          if (opt.triggers?.spawnCapa || opt.triggers?.criticalAutoFail || opt.requireFollowUp?.evidenceFile) {
            flaggedFailures.push({
              questionId: ansKey,
              sectionId: exp.instanceId,
              prompt: q.prompt,
              answerLabel: opt.label,
              spawnCapa: Boolean(opt.triggers?.spawnCapa),
              criticalAutoFail: Boolean(opt.triggers?.criticalAutoFail),
              requiresEvidence: Boolean(opt.requireFollowUp?.evidenceFile),
              requiresComment: Boolean(opt.requireFollowUp?.comment),
            });
            if (opt.triggers?.spawnCapa) {
              outcomeEvents.push({
                type: 'spawn-capa',
                questionId: q.id,
                message: `CAPA required for "${q.prompt}"`,
              });
            }
          }
        }
      }
    }

    const secPct = secMax > 0 ? Math.round((secEarned / secMax) * 100) : 0;
    sectionScores.push({
      sectionId: exp.instanceId,
      title: exp.title,
      earned: secEarned,
      max: secMax,
      percentage: secPct,
      weightPercent: exp.section.sectionWeightPercent ?? 0,
    });
  }

  let percentage = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;
  if (schema.scoringConfig?.mode === 'weighted-sections') {
    const totalWeight = sectionScores.reduce((s, sec) => s + (sec.weightPercent || 0), 0);
    if (totalWeight > 0) {
      percentage = Math.round(
        sectionScores.reduce((s, sec) => s + (sec.percentage * (sec.weightPercent || 0)) / totalWeight, 0)
      );
    }
  }

  const effectiveScoreForBand =
    schema.scoringConfig?.mode === 'sum' ? totalEarned : percentage;

  const bands = schema.scoringConfig?.bands ?? [];
  let matchedBand: QuestionnaireScoringBand | null = null;
  if (criticalAutoFail && bands.length > 0) {
    matchedBand = bands.find((b) => b.tone === 'danger') ?? bands[0];
  } else {
    matchedBand =
      bands.find((b) => effectiveScoreForBand >= b.minScore && effectiveScoreForBand <= b.maxScore) ?? null;
  }

  if (matchedBand?.triggerActionId) {
    outcomeEvents.push({
      type: 'band-trigger',
      actionId: matchedBand.triggerActionId,
      message: `Outcome band "${matchedBand.label}" matched (${effectiveScoreForBand}).`,
    });
  }

  const dimensions: DimensionScoreBreakdown[] = Array.from(dimAcc.entries()).map(([dimension, d]) => ({
    dimension,
    earned: d.earned,
    max: d.max,
    percentage: d.max > 0 ? Math.round((d.earned / d.max) * 100) : 0,
  }));

  return {
    totalEarned,
    totalMax,
    percentage,
    criticalAutoFail,
    screenOutMessage,
    matchedBand,
    sectionScores,
    dimensions,
    flaggedFailures,
    outcomeEvents,
  };
}
