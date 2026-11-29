import type {
  QuestionOptionSchema,
  QuestionSchema,
  QuestionnaireSchema,
  QuestionnaireSectionSchema,
} from '../../schemas/questionnaire.schema';
import type { RuleContext } from '../../schemas/expression.types';
import { evaluateCondition } from '../rule-engine/expression';
import { resolvePipedText } from './piping-engine';

export interface ExpandedSection {
  instanceId: string;
  baseSectionId: string;
  title: string;
  loopItem?: { value: string; label: string };
  section: QuestionnaireSectionSchema;
}

export interface BranchingLintIssue {
  code: 'unreachable-section' | 'missing-jump-target' | 'cycle';
  sectionId: string;
  message: string;
}

export interface BranchingDagSummary {
  nodes: Array<{ id: string; label: string; kind: 'trigger' | 'condition' | 'approval' | 'action' }>;
  edges: Array<{ id: string; source: string; target: string; label?: string }>;
  issues: BranchingLintIssue[];
}

export function buildRuleCtx(
  answers: Record<string, unknown>,
  subject?: Record<string, unknown>
): RuleContext {
  return {
    values: { ...answers, ...(subject ? { subject } : {}) },
    row: undefined,
  };
}

export function isSectionVisible(
  section: QuestionnaireSectionSchema,
  answers: Record<string, unknown>,
  subject?: Record<string, unknown>
): boolean {
  if (!section.visibleWhen) return true;
  return evaluateCondition(section.visibleWhen, buildRuleCtx(answers, subject), true);
}

export function isQuestionVisible(
  question: QuestionSchema,
  answers: Record<string, unknown>,
  subject?: Record<string, unknown>
): boolean {
  if (!question.visibleWhen) return true;
  return evaluateCondition(question.visibleWhen, buildRuleCtx(answers, subject), true);
}

/**
 * Resolves options for a question:
 * - Applies carryForward (selected / unselected from source question)
 * - Filters per-option visibleWhen rules
 * - Preserves pinPosition ('top' / 'bottom') across randomization
 */
export function resolveQuestionOptions(
  question: QuestionSchema,
  allQuestionsById: Record<string, QuestionSchema>,
  answers: Record<string, unknown>,
  subject?: Record<string, unknown>
): QuestionOptionSchema[] {
  let pool: QuestionOptionSchema[] = [];

  if (question.carryForward) {
    const srcQ = allQuestionsById[question.carryForward.fromQuestionId];
    const srcAns = answers[question.carryForward.fromQuestionId];
    const selectedSet = new Set<string>(
      Array.isArray(srcAns)
        ? srcAns.map(String)
        : srcAns !== undefined && srcAns !== null && srcAns !== ''
          ? [String(srcAns)]
          : []
    );
    const srcOpts = srcQ?.options ?? [];
    pool = srcOpts.filter((o) =>
      question.carryForward!.mode === 'selected'
        ? selectedSet.has(o.value)
        : !selectedSet.has(o.value)
    );
  } else {
    pool = [...(question.options ?? [])];
  }

  const ctx = buildRuleCtx(answers, subject);
  const visible = pool.filter((o) =>
    o.visibleWhen ? evaluateCondition(o.visibleWhen, ctx, true) : true
  );

  const pinnedTop = visible.filter((o) => o.pinPosition === 'top');
  const pinnedBottom = visible.filter((o) => o.pinPosition === 'bottom');
  const middle = visible.filter((o) => !o.pinPosition);

  if (question.randomizeChoices && middle.length > 1) {
    // Deterministic seeded order per question.id so renders stay stable
    let seed = 0;
    for (let i = 0; i < question.id.length; i++) {
      seed = (seed * 31 + question.id.charCodeAt(i)) >>> 0;
    }
    for (let i = middle.length - 1; i > 0; i--) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [middle[i], middle[j]] = [middle[j], middle[i]];
    }
  }

  return [...pinnedTop, ...middle, ...pinnedBottom];
}

/**
 * Expands sections supporting Loop & Merge (`loopForEachSelected`) and filters hidden sections.
 */
export function expandSectionsWithLoops(
  schema: QuestionnaireSchema,
  answers: Record<string, unknown>,
  subject?: Record<string, unknown>
): ExpandedSection[] {
  const allQuestionsById: Record<string, QuestionSchema> = {};
  for (const sec of schema.sections) {
    for (const q of sec.questions) allQuestionsById[q.id] = q;
  }

  const out: ExpandedSection[] = [];
  for (const sec of schema.sections) {
    if (!isSectionVisible(sec, answers, subject)) continue;

    if (sec.loopForEachSelected) {
      const srcQ = allQuestionsById[sec.loopForEachSelected.sourceQuestionId];
      const raw = answers[sec.loopForEachSelected.sourceQuestionId];
      const selectedValues = Array.isArray(raw)
        ? raw.map(String)
        : raw !== undefined && raw !== null && raw !== ''
          ? [String(raw)]
          : [];

      if (selectedValues.length === 0) continue;

      for (const val of selectedValues) {
        const label = srcQ?.options?.find((o) => o.value === val)?.label ?? val;
        const loopItem = { value: val, label };
        out.push({
          instanceId: `${sec.id}__${val}`,
          baseSectionId: sec.id,
          title: resolvePipedText(sec.loopForEachSelected.titleTemplate, {
            answers,
            questionsById: allQuestionsById,
            loopItem,
            subject,
          }),
          loopItem,
          section: sec,
        });
      }
    } else {
      out.push({
        instanceId: sec.id,
        baseSectionId: sec.id,
        title: resolvePipedText(sec.title, { answers, questionsById: allQuestionsById, subject }),
        section: sec,
      });
    }
  }
  return out;
}

/**
 * Analyzes section transitions, conditional jumps, and detects cycles or missing jump targets.
 */
export function lintBranchingDag(schema: QuestionnaireSchema): BranchingDagSummary {
  const sectionIds = new Set(schema.sections.map((s) => s.id));
  const nodes = schema.sections.map((s, idx) => ({
    id: s.id,
    label: s.title || `Section ${idx + 1}`,
    kind: (idx === 0 ? 'trigger' : s.assignedRole ? 'approval' : 'condition') as
      | 'trigger'
      | 'condition'
      | 'approval'
      | 'action',
  }));

  const edges: Array<{ id: string; source: string; target: string; label?: string }> = [];
  const issues: BranchingLintIssue[] = [];
  const incoming = new Set<string>();

  schema.sections.forEach((sec, idx) => {
    const nextSec = schema.sections[idx + 1];
    if (nextSec) {
      edges.push({ id: `seq_${sec.id}_${nextSec.id}`, source: sec.id, target: nextSec.id, label: 'Next' });
      incoming.add(nextSec.id);
    }

    for (const q of sec.questions) {
      for (const opt of q.options ?? []) {
        const target = opt.triggers?.jumpToSectionId;
        if (!target) continue;
        if (!sectionIds.has(target)) {
          issues.push({
            code: 'missing-jump-target',
            sectionId: sec.id,
            message: `Question "${q.prompt}" references missing jump section "${target}".`,
          });
        } else {
          edges.push({
            id: `jump_${sec.id}_${q.id}_${opt.id}`,
            source: sec.id,
            target,
            label: opt.label,
          });
          incoming.add(target);
        }
      }
    }
  });

  // Reachability from first section
  if (schema.sections.length > 0) {
    const adj = new Map<string, string[]>();
    nodes.forEach((n) => adj.set(n.id, []));
    edges.forEach((e) => adj.get(e.source)?.push(e.target));

    const reachable = new Set<string>();
    const queue = [schema.sections[0].id];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (reachable.has(cur)) continue;
      reachable.add(cur);
      for (const nxt of adj.get(cur) ?? []) queue.push(nxt);
    }

    for (const sec of schema.sections) {
      if (!reachable.has(sec.id)) {
        issues.push({
          code: 'unreachable-section',
          sectionId: sec.id,
          message: `Section "${sec.title}" is unreachable from the start section.`,
        });
      }
    }

    // Cycle check (DFS)
    const state = new Map<string, 'visiting' | 'done'>();
    const visit = (id: string) => {
      state.set(id, 'visiting');
      for (const nxt of adj.get(id) ?? []) {
        if (state.get(nxt) === 'visiting') {
          issues.push({
            code: 'cycle',
            sectionId: nxt,
            message: `Branching cycle detected involving section "${nxt}".`,
          });
        } else if (!state.has(nxt)) {
          visit(nxt);
        }
      }
      state.set(id, 'done');
    };
    nodes.forEach((n) => {
      if (!state.has(n.id)) visit(n.id);
    });
  }

  return { nodes, edges, issues };
}
