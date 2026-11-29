import type { QuestionnaireSchema } from '../../schemas/questionnaire.schema';
import { evaluateQuestionnaireScore, type QuestionnaireScoreResult } from './scoring-engine';

export interface QuestionnaireFollowUpPayload {
  comment?: string;
  files?: Array<{ name: string; size?: number; dataUrl?: string }>;
}

export interface QuestionnaireStoreSnapshot {
  schema: QuestionnaireSchema;
  answers: Record<string, unknown>;
  followUps: Record<string, QuestionnaireFollowUpPayload>;
  activeSectionIdx: number;
  activeQuestionIdx: number;
  submitted: boolean;
  canUndo: boolean;
  canRedo: boolean;
  score: QuestionnaireScoreResult;
}

/**
 * Pure-TS reactive Questionnaire runtime store (compatible with useSyncExternalStore).
 */
export class QuestionnaireStore {
  private snapshot: QuestionnaireStoreSnapshot;
  private undoStack: Array<Record<string, unknown>> = [];
  private redoStack: Array<Record<string, unknown>> = [];
  private listeners = new Set<() => void>();
  private subject?: Record<string, unknown>;

  constructor(
    schema: QuestionnaireSchema,
    initialAnswers: Record<string, unknown> = {},
    subject?: Record<string, unknown>
  ) {
    this.subject = subject;
    const answers = structuredClone(initialAnswers);
    this.snapshot = {
      schema,
      answers,
      followUps: {},
      activeSectionIdx: 0,
      activeQuestionIdx: 0,
      submitted: false,
      canUndo: false,
      canRedo: false,
      score: evaluateQuestionnaireScore(schema, answers, subject),
    };
  }

  getSnapshot = (): QuestionnaireStoreSnapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private emit(next: QuestionnaireStoreSnapshot): void {
    this.snapshot = next;
    this.listeners.forEach((fn) => fn());
  }

  setAnswer(questionKey: string, value: unknown): void {
    this.undoStack.push(this.snapshot.answers);
    this.redoStack = [];
    const answers = { ...this.snapshot.answers, [questionKey]: value };
    this.emit({
      ...this.snapshot,
      answers,
      canUndo: this.undoStack.length > 0,
      canRedo: false,
      score: evaluateQuestionnaireScore(this.snapshot.schema, answers, this.subject),
    });
  }

  setFollowUp(questionKey: string, patch: Partial<QuestionnaireFollowUpPayload>): void {
    const prev = this.snapshot.followUps[questionKey] ?? {};
    this.emit({
      ...this.snapshot,
      followUps: {
        ...this.snapshot.followUps,
        [questionKey]: { ...prev, ...patch },
      },
    });
  }

  setCursor(sectionIdx: number, questionIdx = 0): void {
    this.emit({
      ...this.snapshot,
      activeSectionIdx: Math.max(0, sectionIdx),
      activeQuestionIdx: Math.max(0, questionIdx),
    });
  }

  updateSchema(schema: QuestionnaireSchema): void {
    this.emit({
      ...this.snapshot,
      schema,
      score: evaluateQuestionnaireScore(schema, this.snapshot.answers, this.subject),
    });
  }

  markSubmitted(): void {
    this.emit({ ...this.snapshot, submitted: true });
  }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(this.snapshot.answers);
    this.emit({
      ...this.snapshot,
      answers: prev,
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
      score: evaluateQuestionnaireScore(this.snapshot.schema, prev, this.subject),
    });
  }

  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(this.snapshot.answers);
    this.emit({
      ...this.snapshot,
      answers: next,
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
      score: evaluateQuestionnaireScore(this.snapshot.schema, next, this.subject),
    });
  }
}

/** Immutable version publishing & draft forking helpers */
export function publishQuestionnaireVersion(schema: QuestionnaireSchema): QuestionnaireSchema {
  return {
    ...structuredClone(schema),
    status: 'published',
  };
}

export function forkQuestionnaireDraft(published: QuestionnaireSchema): QuestionnaireSchema {
  return {
    ...structuredClone(published),
    version: published.version + 1,
    status: 'draft',
  };
}
