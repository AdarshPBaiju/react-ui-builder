import React from 'react';
import { GitBranch, Lock } from 'lucide-react';
import type { QuestionnaireSchema } from '../../../core/schemas/questionnaire.schema';
import {
  forkQuestionnaireDraft,
  publishQuestionnaireVersion,
} from '../../../core/engines/questionnaire-engine/questionnaire-store';
import { Badge } from '../../../react/primitives/BadgeAvatar';
import { Button } from '../../../react/primitives/Button';
import { EngineInput } from '../../../react/primitives/EngineInput';

export interface TranslationMatrixViewProps {
  schema: QuestionnaireSchema;
  onChange: (next: QuestionnaireSchema) => void;
}

const LOCALES = ['en', 'hi', 'ar'] as const;

export const TranslationMatrixView: React.FC<TranslationMatrixViewProps> = ({
  schema,
  onChange,
}) => {
  const translations = schema.translations ?? {};

  const updateKey = (locale: string, key: string, value: string) => {
    onChange({
      ...schema,
      translations: {
        ...translations,
        [locale]: {
          ...(translations[locale] ?? {}),
          [key]: value,
        },
      },
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Version Governance */}
      <div className="p-4 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-[var(--uie-text-primary)]">
              Version Governance
            </h3>
            <Badge tone={schema.status === 'published' ? 'success' : 'warning'}>
              v{schema.version}.0 · {schema.status.toUpperCase()}
            </Badge>
          </div>
          <p className="text-xs text-[var(--uie-text-secondary)] mt-0.5">
            Published versions are immutable. Fork a draft to evolve logic or scoring safely.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {schema.status === 'draft' ? (
            <Button
              size="sm"
              intent="primary"
              leftIcon={<Lock className="w-3.5 h-3.5" />}
              onClick={() => onChange(publishQuestionnaireVersion(schema))}
            >
              Publish v{schema.version}.0
            </Button>
          ) : (
            <Button
              size="sm"
              variant="soft"
              intent="primary"
              leftIcon={<GitBranch className="w-3.5 h-3.5" />}
              onClick={() => onChange(forkQuestionnaireDraft(schema))}
            >
              Fork v{schema.version + 1} Draft
            </Button>
          )}
        </div>
      </div>

      {/* Translation Matrix */}
      <div className="overflow-x-auto rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]">
        <table className="w-full text-xs border-collapse">
          <thead className="bg-[var(--uie-bg-subtle)] border-b border-[var(--uie-border-default)]">
            <tr>
              <th className="p-2.5 text-left w-56">Key / Default Prompt</th>
              {LOCALES.map((loc) => (
                <th key={loc} className="p-2.5 text-left uppercase">
                  {loc} {loc === 'ar' ? '(RTL)' : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--uie-border-subtle)]">
            {schema.sections.flatMap((sec) =>
              sec.questions.map((q) => (
                <tr key={q.id}>
                  <td className="p-2 font-medium text-[var(--uie-text-primary)]">
                    <div className="font-mono text-[10px] text-[var(--uie-text-muted)]">{q.id}</div>
                    <div className="truncate max-w-[200px]">{q.prompt}</div>
                  </td>
                  {LOCALES.map((loc) => (
                    <td key={loc} className="p-2">
                      <EngineInput
                        size="xs"
                        dir={loc === 'ar' ? 'rtl' : 'ltr'}
                        aria-label={`${q.id} translation ${loc}`}
                        value={translations[loc]?.[q.id] ?? (loc === 'en' ? q.prompt : '')}
                        onChange={(e) => updateKey(loc, q.id, e.target.value)}
                      />
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
