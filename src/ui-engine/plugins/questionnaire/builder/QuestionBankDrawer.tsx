import React from 'react';
import { BookPlus, Link2 } from 'lucide-react';
import {
  REUSABLE_QUESTION_BANK,
  type BankQuestionTemplate,
  type QuestionSchema,
} from '../../../core/schemas/questionnaire.schema';
import { Badge } from '../../../react/primitives/BadgeAvatar';
import { Button } from '../../../react/primitives/Button';

export interface QuestionBankDrawerProps {
  templates?: BankQuestionTemplate[];
  onInsertQuestion: (question: QuestionSchema, linked: boolean) => void;
}

export const QuestionBankDrawer: React.FC<QuestionBankDrawerProps> = ({
  templates = REUSABLE_QUESTION_BANK,
  onInsertQuestion,
}) => {
  return (
    <div className="space-y-2.5 text-xs">
      <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
        Reusable Question Bank
      </div>
      {templates.map((item) => (
        <div
          key={item.bankId}
          className="p-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] space-y-2"
        >
          <div className="flex items-center justify-between gap-1">
            <Badge tone="info">{item.domain}</Badge>
            <span className="font-mono text-[10px] text-[var(--uie-text-muted)]">
              {item.question.type}
            </span>
          </div>
          <p className="font-medium text-[var(--uie-text-primary)] line-clamp-2">
            {item.question.prompt}
          </p>
          <div className="flex items-center gap-1.5">
            <Button
              size="xs"
              variant="soft"
              intent="primary"
              leftIcon={<Link2 className="w-3 h-3" />}
              onClick={() =>
                onInsertQuestion(
                  {
                    ...structuredClone(item.question),
                    id: `q_${Date.now().toString(36)}`,
                    bankQuestionId: item.bankId,
                    bankLinked: true,
                  },
                  true
                )
              }
            >
              Link
            </Button>
            <Button
              size="xs"
              variant="outline"
              intent="neutral"
              leftIcon={<BookPlus className="w-3 h-3" />}
              onClick={() =>
                onInsertQuestion(
                  {
                    ...structuredClone(item.question),
                    id: `q_${Date.now().toString(36)}`,
                    bankQuestionId: undefined,
                    bankLinked: false,
                  },
                  false
                )
              }
            >
              Copy
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
};
