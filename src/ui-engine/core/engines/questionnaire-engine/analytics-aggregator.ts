import type { QuestionnaireSchema } from '../../schemas/questionnaire.schema';
import { evaluateQuestionnaireScore } from './scoring-engine';

export interface QuestionnaireSubmissionRecord {
  id: string;
  answers: Record<string, unknown>;
  groupKey?: string;
}

export interface OptionDistributionStat {
  optionValue: string;
  label: string;
  count: number;
  percent: number;
}

export interface QuestionAnalyticsSummary {
  questionId: string;
  prompt: string;
  responseCount: number;
  distribution: OptionDistributionStat[];
  enpsScore?: number;
}

export interface GroupBreakdownSummary {
  groupKey: string;
  responseCount: number;
  suppressedForKAnonymity: boolean;
  averagePercentage: number;
}

export interface QuestionnaireAnalyticsReport {
  totalResponses: number;
  averageScorePercent: number;
  passRatePercent: number;
  questionStats: QuestionAnalyticsSummary[];
  groupBreakdowns: GroupBreakdownSummary[];
}

export function aggregateQuestionnaireResponses(
  schema: QuestionnaireSchema,
  submissions: readonly QuestionnaireSubmissionRecord[]
): QuestionnaireAnalyticsReport {
  const totalResponses = submissions.length;
  const minK = schema.anonymity?.minKAnonymity ?? 0;

  let pctSum = 0;
  let passCount = 0;
  const groupBuckets = new Map<string, number[]>();

  for (const sub of submissions) {
    const scored = evaluateQuestionnaireScore(schema, sub.answers);
    pctSum += scored.percentage;
    if (!scored.criticalAutoFail && scored.matchedBand?.tone !== 'danger') {
      passCount += 1;
    }
    if (sub.groupKey) {
      const list = groupBuckets.get(sub.groupKey) ?? [];
      list.push(scored.percentage);
      groupBuckets.set(sub.groupKey, list);
    }
  }

  const questionStats: QuestionAnalyticsSummary[] = [];
  for (const sec of schema.sections) {
    for (const q of sec.questions) {
      let responseCount = 0;
      const optCounts = new Map<string, number>();
      let promoters = 0;
      let detractors = 0;

      for (const sub of submissions) {
        const val = sub.answers[q.id];
        if (val === undefined || val === null || val === '') continue;
        responseCount += 1;

        if (q.type === 'nps') {
          const n = Number(val);
          if (n >= 9) promoters += 1;
          else if (n <= 6) detractors += 1;
        }

        const list = Array.isArray(val) ? val.map(String) : [String(val)];
        for (const item of list) {
          optCounts.set(item, (optCounts.get(item) ?? 0) + 1);
        }
      }

      const distribution: OptionDistributionStat[] = (q.options ?? []).map((opt) => {
        const c = optCounts.get(opt.value) ?? 0;
        return {
          optionValue: opt.value,
          label: opt.label,
          count: c,
          percent: responseCount > 0 ? Math.round((c / responseCount) * 100) : 0,
        };
      });

      const enpsScore =
        q.type === 'nps' && responseCount > 0
          ? Math.round(((promoters - detractors) / responseCount) * 100)
          : undefined;

      questionStats.push({
        questionId: q.id,
        prompt: q.prompt,
        responseCount,
        distribution,
        enpsScore,
      });
    }
  }

  const groupBreakdowns: GroupBreakdownSummary[] = Array.from(groupBuckets.entries()).map(
    ([groupKey, scores]) => {
      const suppressed = minK > 0 && scores.length < minK;
      const avg =
        scores.length > 0
          ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
          : 0;
      return {
        groupKey,
        responseCount: scores.length,
        suppressedForKAnonymity: suppressed,
        averagePercentage: suppressed ? 0 : avg,
      };
    }
  );

  return {
    totalResponses,
    averageScorePercent: totalResponses > 0 ? Math.round(pctSum / totalResponses) : 0,
    passRatePercent: totalResponses > 0 ? Math.round((passCount / totalResponses) * 100) : 0,
    questionStats,
    groupBreakdowns,
  };
}
