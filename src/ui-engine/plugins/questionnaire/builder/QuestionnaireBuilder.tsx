import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  GitBranch,
  Globe,
  ListChecks,
  PanelLeft,
  Plus,
  Sliders,
} from 'lucide-react';
import type {
  QuestionSchema,
  QuestionnaireSchema,
  QuestionnaireSectionSchema,
} from '../../../core/schemas/questionnaire.schema';
import { lintBranchingDag } from '../../../core/engines/questionnaire-engine/branching-engine';
import { Badge } from '../../../react/primitives/BadgeAvatar';
import { Button, EngineButton, IconButton } from '../../../react/primitives/Button';
import { EngineInput } from '../../../react/primitives/EngineInput';
import { SideDrawer } from '../../../react/overlays/SideDrawer';
import { FlowCanvas } from '../../flow/FlowCanvas';
import { QuestionBankDrawer } from './QuestionBankDrawer';
import { QuestionCardEditor } from './QuestionCardEditor';
import { ScoringBandsEditor } from './ScoringBandsEditor';
import { TranslationMatrixView } from './TranslationMatrixView';
import { QuestionnaireRunner } from '../runner/QuestionnaireRunner';

export type QuestionnaireStudioMode = 'build' | 'branching' | 'scoring' | 'publish';

export interface QuestionnaireBuilderProps {
  initialSchema?: QuestionnaireSchema;
  onChange?: (schema: QuestionnaireSchema) => void;
}

const DEFAULT_QUESTIONNAIRE_SCHEMA: QuestionnaireSchema = {
  id: 'erp_nabh_audit',
  version: 1,
  status: 'draft',
  title: 'Clinical Quality & Probation Readiness Instrument',
  description: 'Multi-section scored audit & feedback questionnaire',
  category: 'quality-audit',
  defaultLayout: 'audit-split',
  allowRespondentLayoutSwitch: true,
  scoringConfig: {
    mode: 'percentage',
    showLiveScoreToRespondent: true,
    bands: [
      { id: 'pass', label: 'Compliant / Confirmed', minScore: 80, maxScore: 100, tone: 'success' },
      { id: 'warn', label: 'Extend / Observation', minScore: 60, maxScore: 79, tone: 'warning', triggerActionId: 'schedule_review' },
      { id: 'fail', label: 'Critical CAPA Required', minScore: 0, maxScore: 59, tone: 'danger', triggerActionId: 'create_capa' },
    ],
  },
  sections: [
    {
      id: 'sec_safety',
      title: 'Section 1: Clinical & Safety Checks',
      assignedRole: 'auditor',
      questions: [
        {
          id: 'q_hand_rub',
          code: 'IPC_01',
          type: 'audit-tristate',
          prompt: 'Are sterile kits and hand-rub dispensers sealed and within expiry?',
          required: true,
          scoring: { enabled: true, maxPoints: 10, dimensions: ['safety'] },
          options: [
            { id: 'p', value: 'pass', label: 'Pass', weight: 10 },
            {
              id: 'f',
              value: 'fail',
              label: 'Fail',
              weight: 0,
              requireFollowUp: { comment: true, evidenceFile: true },
              triggers: { spawnCapa: true },
            },
            { id: 'na', value: 'na', label: 'N/A', weight: 0, excludeFromDenominator: true, pinPosition: 'bottom' },
          ],
        },
      ],
    },
  ],
};

export const QuestionnaireBuilder: React.FC<QuestionnaireBuilderProps> = ({
  initialSchema = DEFAULT_QUESTIONNAIRE_SCHEMA,
  onChange,
}) => {
  const [schema, setSchema] = useState<QuestionnaireSchema>(initialSchema);
  const [mode, setMode] = useState<QuestionnaireStudioMode>('build');
  const [railOpen, setRailOpen] = useState(true);
  const [railTab, setRailTab] = useState<'outline' | 'bank'>('outline');
  const [activeSectionId, setActiveSectionId] = useState<string>(schema.sections[0]?.id ?? '');
  const [expandedQuestionId, setExpandedQuestionId] = useState<string>(
    schema.sections[0]?.questions[0]?.id ?? ''
  );
  const [settingsQuestionId, setSettingsQuestionId] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const commitSchema = (next: QuestionnaireSchema) => {
    setSchema(next);
    onChange?.(next);
  };

  const activeSection =
    schema.sections.find((s) => s.id === activeSectionId) ?? schema.sections[0];

  const dagSummary = useMemo(() => lintBranchingDag(schema), [schema]);

  const updateQuestionInSection = (sectionId: string, qId: string, nextQ: QuestionSchema) => {
    commitSchema({
      ...schema,
      sections: schema.sections.map((sec) =>
        sec.id === sectionId
          ? { ...sec, questions: sec.questions.map((q) => (q.id === qId ? nextQ : q)) }
          : sec
      ),
    });
  };

  const addQuestionToActiveSection = (custom?: QuestionSchema) => {
    if (!activeSection) return;
    const newQ: QuestionSchema =
      custom ?? {
        id: `q_${Date.now().toString(36)}`,
        type: 'single-choice',
        prompt: 'New evaluation question',
        scoring: { enabled: true, maxPoints: 5 },
        options: [
          { id: 'o1', value: 'yes', label: 'Yes', weight: 5 },
          { id: 'o2', value: 'no', label: 'No', weight: 0 },
        ],
      };
    commitSchema({
      ...schema,
      sections: schema.sections.map((sec) =>
        sec.id === activeSection.id ? { ...sec, questions: [...sec.questions, newQ] } : sec
      ),
    });
    setExpandedQuestionId(newQ.id);
  };

  const addSection = () => {
    const newSec: QuestionnaireSectionSchema = {
      id: `sec_${Date.now().toString(36)}`,
      title: `Section ${schema.sections.length + 1}`,
      questions: [],
    };
    commitSchema({ ...schema, sections: [...schema.sections, newSec] });
    setActiveSectionId(newSec.id);
  };

  const settingsQuestion =
    activeSection?.questions.find((q) => q.id === settingsQuestionId) ?? null;

  return (
    <div className="rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-canvas)] overflow-hidden flex flex-col">
      {/* Top 4-Mode Studio Bar */}
      <header className="px-4 py-2.5 bg-[var(--uie-bg-surface)] border-b border-[var(--uie-border-default)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {mode === 'build' && (
            <IconButton
              ariaLabel="Toggle left outline rail"
              size="xs"
              variant="ghost"
              intent="neutral"
              icon={<PanelLeft className="w-4 h-4" />}
              onClick={() => setRailOpen((p) => !p)}
            />
          )}
          <EngineInput
            size="xs"
            aria-label="Questionnaire title"
            value={schema.title}
            onChange={(e) => commitSchema({ ...schema, title: e.target.value })}
            className="font-bold max-w-xs"
          />
          <Badge tone={schema.status === 'published' ? 'success' : 'neutral'}>
            v{schema.version} · {schema.status}
          </Badge>
        </div>

        <nav
          role="tablist"
          aria-label="Questionnaire studio modes"
          className="inline-flex items-center gap-1 p-0.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]"
        >
          {(
            [
              ['build', 'Build', <ListChecks key="b" className="w-3.5 h-3.5" />],
              ['branching', 'Branching Map', <GitBranch key="l" className="w-3.5 h-3.5" />],
              ['scoring', 'Scoring & Triggers', <Sliders key="s" className="w-3.5 h-3.5" />],
              ['publish', 'Translations & Publish', <Globe key="p" className="w-3.5 h-3.5" />],
            ] as Array<[QuestionnaireStudioMode, string, React.ReactNode]>
          ).map(([id, label, icon]) => (
            <EngineButton
              key={id}
              role="tab"
              aria-selected={mode === id}
              onClick={() => setMode(id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--uie-radius-sm)] text-xs font-semibold transition-colors ${
                mode === id
                  ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-accent-primary)] shadow-xs'
                  : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'
              }`}
            >
              {icon}
              <span>{label}</span>
            </EngineButton>
          ))}
        </nav>

        <Button
          size="xs"
          variant="soft"
          intent="primary"
          leftIcon={<Eye className="w-3.5 h-3.5" />}
          onClick={() => setPreviewOpen(true)}
        >
          Preview Runner
        </Button>
      </header>

      {/* Main Workspace Body */}
      <div className="flex-1 flex min-h-[420px]">
        {mode === 'build' && (
          <>
            {/* Collapsible 260px Left Rail */}
            {railOpen && (
              <aside className="w-[260px] shrink-0 border-r border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-3 flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)]">
                  <EngineButton
                    aria-pressed={railTab === 'outline'}
                    onClick={() => setRailTab('outline')}
                    className={`py-1 rounded text-[11px] font-semibold ${
                      railTab === 'outline'
                        ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-accent-primary)] shadow-xs'
                        : 'text-[var(--uie-text-muted)]'
                    }`}
                  >
                    Outline
                  </EngineButton>
                  <EngineButton
                    aria-pressed={railTab === 'bank'}
                    onClick={() => setRailTab('bank')}
                    className={`py-1 rounded text-[11px] font-semibold ${
                      railTab === 'bank'
                        ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-accent-primary)] shadow-xs'
                        : 'text-[var(--uie-text-muted)]'
                    }`}
                  >
                    Question Bank
                  </EngineButton>
                </div>

                {railTab === 'outline' ? (
                  <div className="space-y-1.5 flex-1 overflow-y-auto" data-uie-scrollbar="micro">
                    {schema.sections.map((sec) => {
                      const active = sec.id === activeSection?.id;
                      const pts = sec.questions.reduce(
                        (s, q) => s + (q.scoring?.enabled ? q.scoring.maxPoints ?? 0 : 0),
                        0
                      );
                      return (
                        <EngineButton
                          key={sec.id}
                          onClick={() => setActiveSectionId(sec.id)}
                          className={`w-full text-left p-2 rounded-[var(--uie-radius-sm)] border text-xs space-y-1 transition-colors ${
                            active
                              ? 'bg-[var(--uie-accent-soft)]/50 border-[var(--uie-accent-primary)] text-[var(--uie-text-primary)]'
                              : 'border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                          }`}
                        >
                          <div className="font-semibold truncate">{sec.title}</div>
                          <div className="flex items-center justify-between text-[10px] text-[var(--uie-text-muted)] font-mono">
                            <span>{sec.questions.length} q</span>
                            <span>{pts} pts</span>
                          </div>
                        </EngineButton>
                      );
                    })}
                    <Button
                      size="xs"
                      variant="outline"
                      intent="neutral"
                      leftIcon={<Plus className="w-3 h-3" />}
                      onClick={addSection}
                      className="w-full"
                    >
                      Add Section
                    </Button>
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto" data-uie-scrollbar="micro">
                    <QuestionBankDrawer
                      onInsertQuestion={(q) => addQuestionToActiveSection(q)}
                    />
                  </div>
                )}
              </aside>
            )}

            {/* Center Distraction-Free Question Stream (max 820px) */}
            <main className="flex-1 p-5 overflow-y-auto" data-uie-scrollbar="thin">
              {activeSection && (
                <div className="max-w-[820px] mx-auto space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--uie-border-subtle)]">
                    <EngineInput
                      size="sm"
                      aria-label="Active section title"
                      value={activeSection.title}
                      onChange={(e) =>
                        commitSchema({
                          ...schema,
                          sections: schema.sections.map((s) =>
                            s.id === activeSection.id ? { ...s, title: e.target.value } : s
                          ),
                        })
                      }
                      className="font-bold max-w-md"
                    />
                    <Button
                      size="xs"
                      intent="primary"
                      leftIcon={<Plus className="w-3.5 h-3.5" />}
                      onClick={() => addQuestionToActiveSection()}
                    >
                      Add Question
                    </Button>
                  </div>

                  {activeSection.questions.map((q, idx) => (
                    <QuestionCardEditor
                      key={q.id}
                      index={idx}
                      question={q}
                      expanded={expandedQuestionId === q.id}
                      onToggleExpand={() =>
                        setExpandedQuestionId((cur) => (cur === q.id ? '' : q.id))
                      }
                      onChange={(nextQ) => updateQuestionInSection(activeSection.id, q.id, nextQ)}
                      onOpenSettings={() => setSettingsQuestionId(q.id)}
                      onDelete={() =>
                        commitSchema({
                          ...schema,
                          sections: schema.sections.map((s) =>
                            s.id === activeSection.id
                              ? { ...s, questions: s.questions.filter((x) => x.id !== q.id) }
                              : s
                          ),
                        })
                      }
                    />
                  ))}
                </div>
              )}
            </main>
          </>
        )}

        {mode === 'branching' && (
          <div className="flex-1 p-4 space-y-3">
            {dagSummary.issues.length > 0 && (
              <div className="p-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-warning)]/50 bg-[var(--uie-warning-soft)]/40 text-xs space-y-1">
                {dagSummary.issues.map((iss, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-[var(--uie-warning)]">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{iss.message}</span>
                  </div>
                ))}
              </div>
            )}
            <FlowCanvas
              initialNodes={dagSummary.nodes.map((n, i) => ({
                id: n.id,
                label: n.label,
                kind: n.kind,
                x: 60 + (i % 3) * 240,
                y: 60 + Math.floor(i / 3) * 140,
              }))}
              initialEdges={dagSummary.edges}
            />
          </div>
        )}

        {mode === 'scoring' && (
          <div className="flex-1 p-4 overflow-y-auto" data-uie-scrollbar="thin">
            <ScoringBandsEditor schema={schema} onChange={commitSchema} />
          </div>
        )}

        {mode === 'publish' && (
          <div className="flex-1 p-4 overflow-y-auto" data-uie-scrollbar="thin">
            <TranslationMatrixView schema={schema} onChange={commitSchema} />
          </div>
        )}
      </div>

      {/* Contextual Deep Settings Drawer */}
      <SideDrawer
        open={Boolean(settingsQuestion)}
        onClose={() => setSettingsQuestionId(null)}
        side="right"
        size="sm"
        title="Question Governance & Role"
      >
        {settingsQuestion && activeSection && (
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-[var(--uie-text-secondary)] mb-1">
                Assigned Actor Role
              </label>
              <EngineInput
                size="sm"
                placeholder="e.g. employee, manager, auditor"
                value={settingsQuestion.assignedRole ?? ''}
                onChange={(e) =>
                  updateQuestionInSection(activeSection.id, settingsQuestion.id, {
                    ...settingsQuestion,
                    assignedRole: e.target.value || undefined,
                  })
                }
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--uie-text-secondary)] mb-1">
                Analytics Code
              </label>
              <EngineInput
                size="sm"
                placeholder="e.g. Q_SAFETY_01"
                value={settingsQuestion.code ?? ''}
                onChange={(e) =>
                  updateQuestionInSection(activeSection.id, settingsQuestion.id, {
                    ...settingsQuestion,
                    code: e.target.value || undefined,
                  })
                }
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--uie-text-secondary)] mb-1">
                Scoring Dimensions (comma-separated)
              </label>
              <EngineInput
                size="sm"
                placeholder="safety, hygiene, culture"
                value={(settingsQuestion.scoring?.dimensions ?? []).join(', ')}
                onChange={(e) =>
                  updateQuestionInSection(activeSection.id, settingsQuestion.id, {
                    ...settingsQuestion,
                    scoring: {
                      enabled: settingsQuestion.scoring?.enabled ?? true,
                      ...settingsQuestion.scoring,
                      dimensions: e.target.value
                        .split(',')
                        .map((x) => x.trim())
                        .filter(Boolean),
                    },
                  })
                }
              />
            </div>
          </div>
        )}
      </SideDrawer>

      {/* Live Preview Drawer */}
      <SideDrawer
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        side="right"
        size="xl"
        title="Respondent Preview Simulator"
      >
        <QuestionnaireRunner schema={schema} />
      </SideDrawer>
    </div>
  );
};
