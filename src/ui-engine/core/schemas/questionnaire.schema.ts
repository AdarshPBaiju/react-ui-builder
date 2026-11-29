import type { ConditionRule } from './expression.types';

export type QuestionnaireLayoutMode =
  | 'audit-split'
  | 'conversational'
  | 'sectioned-stepper'
  | 'compact-checklist'
  | 'kiosk-touch';

export type QuestionType =
  | 'single-choice'
  | 'multi-choice'
  | 'audit-tristate'
  | 'likert'
  | 'semantic-diff'
  | 'matrix'
  | 'ranking'
  | 'constant-sum'
  | 'nps'
  | 'rating'
  | 'slider'
  | 'hotspot-image'
  | 'short-text'
  | 'long-text'
  | 'number'
  | 'currency'
  | 'date'
  | 'file-evidence'
  | 'signature'
  | 'statement';

export interface QuestionOptionSchema {
  id: string;
  value: string;
  label: string;
  description?: string;
  weight?: number;
  excludeFromDenominator?: boolean;
  isExclusive?: boolean;
  pinPosition?: 'top' | 'bottom';
  maxResponses?: number;
  visibleWhen?: ConditionRule;
  requireFollowUp?: {
    comment?: boolean;
    commentLabel?: string;
    evidenceFile?: boolean;
    minFiles?: number;
  };
  triggers?: {
    criticalAutoFail?: boolean;
    spawnCapa?: boolean;
    screenOutMessage?: string;
    jumpToSectionId?: string;
  };
}

export interface QuestionSchema {
  id: string;
  code?: string;
  bankQuestionId?: string;
  bankLinked?: boolean;
  type: QuestionType;
  prompt: string;
  helpText?: string;
  required?: boolean;
  randomizeChoices?: boolean;
  options?: QuestionOptionSchema[];
  carryForward?: { fromQuestionId: string; mode: 'selected' | 'unselected' };
  likertConfig?: {
    points?: 3 | 5 | 7 | 10;
    leftAnchor?: string;
    rightAnchor?: string;
    showMidpointNeutral?: boolean;
  };
  matrixConfig?: {
    rows: Array<{ id: string; label: string }>;
    columns: Array<{ id: string; label: string; cellType?: 'radio' | 'checkbox' | 'rating' | 'number' }>;
    allowRowNa?: boolean;
  };
  constantSumTarget?: number;
  constantSumUnit?: string;
  sliderConfig?: { min?: number; max?: number; step?: number; leftLabel?: string; rightLabel?: string };
  hotspotConfig?: {
    imageUrl: string;
    zones?: Array<{ id: string; label: string; xPct: number; yPct: number }>;
  };
  scoring?: {
    enabled: boolean;
    maxPoints?: number;
    dimensions?: string[];
    reverseScored?: boolean;
  };
  visibleWhen?: ConditionRule;
  assignedRole?: string;
  visibleToRoles?: string[];
}

export interface QuestionnaireSectionSchema {
  id: string;
  title: string;
  description?: string;
  sectionWeightPercent?: number;
  randomizeQuestions?: boolean;
  loopForEachSelected?: {
    sourceQuestionId: string;
    titleTemplate: string;
  };
  visibleWhen?: ConditionRule;
  assignedRole?: string;
  questions: QuestionSchema[];
}

export interface QuestionnaireScoringBand {
  id: string;
  label: string;
  minScore: number;
  maxScore: number;
  tone: 'success' | 'warning' | 'danger' | 'info';
  triggerActionId?: string;
}

export interface QuestionnaireSchema {
  id: string;
  version: number;
  status: 'draft' | 'published' | 'archived';
  title: string;
  description?: string;
  category?:
    | 'hr-appraisal'
    | 'pulse-survey'
    | 'clinical-screening'
    | 'quality-audit'
    | 'vendor-risk'
    | 'custom';
  defaultLayout: QuestionnaireLayoutMode;
  allowRespondentLayoutSwitch?: boolean;
  anonymity?: {
    mode: 'identified' | 'confidential' | 'anonymous';
    minKAnonymity?: number;
  };
  scoringConfig?: {
    mode: 'none' | 'sum' | 'percentage' | 'weighted-sections';
    showLiveScoreToRespondent?: boolean;
    bands: QuestionnaireScoringBand[];
  };
  translations?: Record<string, Record<string, string>>;
  sections: QuestionnaireSectionSchema[];
}

export interface BankQuestionTemplate {
  bankId: string;
  domain: 'HR Probation' | 'NABH Audit' | 'Clinical Screening' | 'Vendor Risk';
  question: QuestionSchema;
}

export const REUSABLE_QUESTION_BANK: BankQuestionTemplate[] = [
  {
    bankId: 'bank_nabh_hand_hygiene',
    domain: 'NABH Audit',
    question: {
      id: 'q_bank_hand_hygiene',
      code: 'NABH_IPC_01',
      bankQuestionId: 'bank_nabh_hand_hygiene',
      bankLinked: true,
      type: 'audit-tristate',
      prompt: 'Are alcohol-based hand rub dispensers stocked and mounted at point of care?',
      required: true,
      scoring: { enabled: true, maxPoints: 10, dimensions: ['safety', 'hygiene'] },
      options: [
        { id: 'pass', value: 'pass', label: 'Pass', weight: 10 },
        {
          id: 'fail',
          value: 'fail',
          label: 'Fail',
          weight: 0,
          requireFollowUp: { comment: true, commentLabel: 'Root cause & CAPA note', evidenceFile: true, minFiles: 1 },
          triggers: { spawnCapa: true, criticalAutoFail: false },
        },
        { id: 'na', value: 'na', label: 'N/A', weight: 0, excludeFromDenominator: true, pinPosition: 'bottom' },
      ],
    },
  },
  {
    bankId: 'bank_hr_probation_ownership',
    domain: 'HR Probation',
    question: {
      id: 'q_bank_probation_ownership',
      code: 'HR_PROB_04',
      bankQuestionId: 'bank_hr_probation_ownership',
      bankLinked: true,
      type: 'likert',
      prompt: 'Takes clear ownership of deliverables and communicates blockers proactively.',
      required: true,
      likertConfig: {
        points: 5,
        leftAnchor: 'Strongly Disagree',
        rightAnchor: 'Strongly Agree',
        showMidpointNeutral: true,
      },
      scoring: { enabled: true, maxPoints: 5, dimensions: ['delivery', 'communication'] },
    },
  },
  {
    bankId: 'bank_clinical_enps',
    domain: 'Clinical Screening',
    question: {
      id: 'q_bank_enps',
      code: 'PULSE_ENPS',
      bankQuestionId: 'bank_bank_enps',
      bankLinked: true,
      type: 'nps',
      prompt: 'How likely are you to recommend this care unit to colleagues or patients?',
      required: true,
      scoring: { enabled: true, maxPoints: 10, dimensions: ['experience'] },
    },
  },
];
