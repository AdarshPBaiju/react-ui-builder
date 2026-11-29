import type { QuestionSchema } from '../../schemas/questionnaire.schema';

export interface PipingContext {
  answers: Record<string, unknown>;
  questionsById?: Record<string, QuestionSchema>;
  loopItem?: { value: string; label: string };
  subject?: Record<string, unknown>;
}

function getNestedValue(obj: unknown, keyPath: string[]): unknown {
  let cur: unknown = obj;
  for (const k of keyPath) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[k];
  }
  return cur;
}

/**
 * Resolves {{qId.value}}, {{qId.label}}, {{loopItem.label}}, and {{subject.department}} tokens cleanly.
 */
export function resolvePipedText(template: string, ctx: PipingContext): string {
  if (!template || !template.includes('{{')) return template;

  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_match, expr: string) => {
    const parts = expr.split('.');
    const root = parts[0];

    if (root === 'loopItem' && ctx.loopItem) {
      return parts[1] === 'value' ? ctx.loopItem.value : ctx.loopItem.label;
    }

    if (root === 'subject' && ctx.subject) {
      const subVal = getNestedValue(ctx.subject, parts.slice(1));
      return subVal === undefined || subVal === null ? '' : String(subVal);
    }

    const rawAns = ctx.answers[root];
    if (rawAns === undefined || rawAns === null) return '';

    const prop = parts[1];
    if (prop === 'label' && ctx.questionsById?.[root]?.options) {
      const opts = ctx.questionsById[root].options!;
      if (Array.isArray(rawAns)) {
        return rawAns
          .map((v) => opts.find((o) => o.value === String(v))?.label ?? String(v))
          .join(', ');
      }
      return opts.find((o) => o.value === String(rawAns))?.label ?? String(rawAns);
    }

    if (Array.isArray(rawAns)) return rawAns.join(', ');
    if (typeof rawAns === 'object') return JSON.stringify(rawAns);
    return String(rawAns);
  });
}
