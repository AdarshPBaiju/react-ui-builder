import React, { useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { PermissionContext } from '../../../ui-engine/core/schemas/expression.types';
import { evaluatePermission } from '../../../ui-engine/core/engines/rule-engine/permissions';
import { ApprovalFlow } from '../../../ui-engine/plugins/workflows/WorkflowBlocks';
import { DetailPageRenderer } from '../../../ui-engine/react/detail/DetailPageRenderer';
import { EntityViewRenderer } from '../../../ui-engine/react/detail/EntityViewRenderer';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { EngineButton } from '../../../ui-engine/react/primitives/Button';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { useToast } from '../../../ui-engine/react/overlays/ToastCenter';
import {
  SHOWCASE_APPROVAL_STEPS,
  SHOWCASE_DETAIL_RECORDS,
  SHOWCASE_DETAIL_SCHEMA,
  SHOWCASE_ENTITY_SCHEMA,
} from '../showcase.data';

type PersonaId = 'cfo' | 'auditor' | 'clerk';

export const ShowcaseRecord360View: React.FC = () => {
  const { pushToast } = useToast();
  const [surfaceMode, setSurfaceMode] = useState<'detail-360' | 'entity-edit' | 'entity-quick'>('detail-360');
  const [persona, setPersona] = useState<PersonaId>('cfo');
  const [records, setRecords] = useState(SHOWCASE_DETAIL_RECORDS);
  const [recordIdx, setRecordIdx] = useState(0);

  const currentRecord = records[recordIdx];

  const permCtx: PermissionContext = useMemo(() => {
    if (persona === 'cfo') {
      return { roles: ['cfo', 'admin'], scopes: ['tax:reveal', 'po:edit'], recordStatus: currentRecord.status };
    }
    if (persona === 'auditor') {
      return { roles: ['auditor'], scopes: ['tax:reveal'], recordStatus: 'Approved' };
    }
    return { roles: ['clerk'], scopes: [], recordStatus: 'Approved' };
  }, [persona, currentRecord.status]);

  const taxAccess = evaluatePermission(
    { roles: ['cfo', 'auditor'], scopes: ['tax:reveal'], maskIfUnauthorized: true, denyWhenStatus: ['Approved'] },
    permCtx
  );

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-[var(--uie-text-secondary)]">
            3-Mode Record Projection (<code>DetailSchema</code> vs Unified <code>EntitySchema</code>):
          </span>
          <div className="inline-flex flex-wrap items-center gap-1">
            {(
              [
                ['detail-360', 'Standalone 360° Detail'],
                ['entity-edit', 'EntitySchema → Edit Form'],
                ['entity-quick', 'EntitySchema → Quick Drawer View'],
              ] as const
            ).map(([id, label]) => (
              <EngineButton
                key={id}
                aria-pressed={surfaceMode === id}
                onClick={() => setSurfaceMode(id)}
                className={`px-2.5 py-1 rounded-[var(--uie-radius-sm)] font-semibold border ${
                  surfaceMode === id
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] border-transparent'
                    : 'border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)]'
                }`}
              >
                {label}
              </EngineButton>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--uie-border-subtle)]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[var(--uie-text-muted)] inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--uie-accent-primary)]" /> Live ABAC Persona:
            </span>
            {(
              [
                ['cfo', 'CFO (Editable + Reveal)'],
                ['auditor', 'Auditor (ReadOnly + Reveal)'],
                ['clerk', 'Junior Clerk (Masked + ReadOnly)'],
              ] as const
            ).map(([id, label]) => (
              <EngineButton
                key={id}
                onClick={() => setPersona(id)}
                className={`px-2 py-0.5 rounded font-medium border ${
                  persona === id
                    ? 'bg-[var(--uie-accent-soft)] border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)] font-semibold'
                    : 'border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)]'
                }`}
              >
                {label}
              </EngineButton>
            ))}
          </div>
          <Badge tone={taxAccess === 'editable' ? 'success' : taxAccess === 'readOnly' ? 'warning' : 'danger'}>
            Policy Output: {taxAccess}
          </Badge>
        </div>
      </div>

      {surfaceMode === 'detail-360' && (
        <DetailPageRenderer
          schema={SHOWCASE_DETAIL_SCHEMA}
          record={currentRecord}
          hasPrev={recordIdx > 0}
          hasNext={recordIdx < records.length - 1}
          onPrevRecord={() => setRecordIdx((i) => Math.max(0, i - 1))}
          onNextRecord={() => setRecordIdx((i) => Math.min(records.length - 1, i + 1))}
          onInlinePatch={(key, nextVal) => {
            if (persona !== 'cfo') {
              pushToast({ tone: 'danger', title: `RBAC Blocked: Role "${persona}" cannot edit locked fields.` });
              return;
            }
            setRecords((prev) =>
              prev.map((r, i) => (i === recordIdx ? { ...r, [key]: nextVal } : r))
            );
            pushToast({ tone: 'success', title: `Updated ${key} → ${String(nextVal)}` });
          }}
          onAuditReveal={(key) =>
            pushToast({ tone: 'warning', title: `Audit Log: Unmasked sensitive field "${key}" as ${persona}` })
          }
          onAddComment={(text) => {
            setRecords((prev) =>
              prev.map((r, i) =>
                i === recordIdx
                  ? {
                      ...r,
                      events: [
                        ...(r.events ?? []),
                        {
                          id: `ev_${Date.now()}`,
                          category: 'comment' as const,
                          actor: `Active Role (${persona.toUpperCase()})`,
                          timestamp: 'Just now',
                          message: text,
                        },
                      ],
                    }
                  : r
              )
            );
          }}
        />
      )}

      {surfaceMode === 'entity-edit' && (
        <EntityViewRenderer
          entity={SHOWCASE_ENTITY_SCHEMA}
          mode="edit"
          record={currentRecord}
          onSubmitForm={(vals) => {
            setRecords((prev) => prev.map((r, i) => (i === recordIdx ? { ...r, ...vals } : r)));
            pushToast({ tone: 'success', title: 'EntitySchema Edit View saved cleanly' });
          }}
        />
      )}

      {surfaceMode === 'entity-quick' && (
        <EntityViewRenderer
          entity={SHOWCASE_ENTITY_SCHEMA}
          mode="quickDrawer"
          record={currentRecord}
        />
      )}

      {/* Multi-Stage Enterprise Approval Chain */}
      <Card>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--uie-text-primary)]">
              Multi-Stage SLA Approval Chain (<code>ApprovalFlow</code>)
            </h3>
            <Badge tone="info">Sequential Workflow</Badge>
          </div>
          <ApprovalFlow
            steps={SHOWCASE_APPROVAL_STEPS}
            onDecision={(stepId, decision) =>
              pushToast({
                tone: decision === 'approved' ? 'success' : 'danger',
                title: `Approval stage ${stepId} ${decision}`,
              })
            }
          />
        </div>
      </Card>
    </div>
  );
};
