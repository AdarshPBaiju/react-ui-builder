import { useMemo, useState } from 'react';
import { FileText } from 'lucide-react';
import type {
  DetailActivityEvent,
  DetailBlockSchema,
  DetailSchema,
} from '../../core/schemas/detail.schema';
import type { PermissionContext } from '../../core/schemas/expression.types';
import { evaluateCondition } from '../../core/engines/rule-engine/expression';
import { computeRecordFieldDiffs } from '../../core/engines/detail-engine/detail-utils';
import { FormStore } from '../../core/engines/form-engine/form-store';
import { ChartBlock } from '../../plugins/charts/ChartBlock';
import { Badge } from '../primitives/BadgeAvatar';
import { EngineButton } from '../primitives/Button';
import { Alert } from '../primitives/FeedbackStates';
import { DataTableBlock } from '../table/DataTableBlock';
import { TreeListBlock } from '../tree-list/TreeListBlock';
import { FormRenderer } from '../form/FormRenderer';
import { DetailHeroHeader } from './DetailHeroHeader';
import { DetailKeyValueGrid } from './DetailKeyValueGrid';
import { DetailWorkflowRibbon } from './DetailWorkflowRibbon';
import { DetailActivityTimeline } from './DetailActivityTimeline';

export interface DetailPageRendererProps<TRecord = Record<string, unknown>> {
  schema: DetailSchema<TRecord>;
  record: TRecord & Record<string, unknown>;
  permCtx?: PermissionContext;
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrevRecord?: () => void;
  onNextRecord?: () => void;
  onInlinePatch?: (key: string, nextVal: unknown) => Promise<void> | void;
  onAuditReveal?: (key: string) => void;
  onAddComment?: (text: string) => Promise<void> | void;
}

export function DetailPageRenderer<TRecord = Record<string, unknown>>({
  schema,
  record,
  permCtx,
  hasPrev,
  hasNext,
  onPrevRecord,
  onNextRecord,
  onInlinePatch,
  onAuditReveal,
  onAddComment,
}: DetailPageRendererProps<TRecord>) {
  const [activeTabId, setActiveTabId] = useState(schema.tabs?.[0]?.id ?? '');
  const [printPreview, setPrintPreview] = useState(false);
  const [changedDiffsOnly, setChangedDiffsOnly] = useState(true);
  const [compactHero, setCompactHero] = useState(false);

  const effectivePrint = printPreview;
  const hideActions = effectivePrint && schema.printConfig?.hideActions !== false;

  const visibleBanners = useMemo(
    () =>
      (schema.pinnedBanners ?? []).filter((b) =>
        evaluateCondition(b.visibleWhen, { values: record, permissions: permCtx }, true)
      ),
    [schema.pinnedBanners, record, permCtx]
  );

  const renderBlock = (block: DetailBlockSchema) => {
    switch (block.kind) {
      case 'key-value-grid':
        return (
          <DetailKeyValueGrid
            key={block.id}
            title={block.title}
            columns={block.columns}
            items={block.items}
            record={record}
            enableInlineEdit={Boolean(schema.enableInlineFieldEdit && !effectivePrint)}
            permCtx={permCtx}
            onInlinePatch={onInlinePatch}
            onAuditReveal={onAuditReveal}
          />
        );

      case 'kpi-strip':
        return (
          <div key={block.id} className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {block.metrics.map((m) => (
              <div
                key={m.fieldKey}
                className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]"
              >
                <div className="text-[11px] font-semibold uppercase text-[var(--uie-text-muted)]">
                  {m.label}
                </div>
                <div className="text-lg font-bold font-mono text-[var(--uie-text-primary)] mt-1 tabular-nums">
                  {m.prefix ?? ''}
                  {String(record[m.fieldKey] ?? '0')}
                  {m.suffix ?? ''}
                </div>
              </div>
            ))}
          </div>
        );

      case 'chart-block': {
        const data = Array.isArray(record[block.dataKey])
          ? (record[block.dataKey] as Array<{ id: string; label: string; value: number }>)
          : [];
        return (
          <ChartBlock
            key={block.id}
            variant={block.variant ?? 'bar'}
            title={block.title}
            data={data}
          />
        );
      }

      case 'related-table': {
        const rows = Array.isArray(record[block.rowsKey])
          ? (record[block.rowsKey] as Array<Record<string, unknown>>)
          : [];
        return (
          <div key={block.id} className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--uie-text-secondary)]">
              {block.title}
            </h3>
            <DataTableBlock
              schema={{ ...block.schema, mode: 'fe', data: rows }}
              stateSync="state"
            />
          </div>
        );
      }

      case 'related-tree': {
        const roots = Array.isArray(record[block.rootsKey])
          ? (record[block.rootsKey] as any[])
          : [];
        return (
          <div key={block.id} className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--uie-text-secondary)]">
              {block.title}
            </h3>
            <TreeListBlock schema={block.schema} data={roots} permCtx={permCtx} />
          </div>
        );
      }

      case 'activity-timeline': {
        const events = Array.isArray(record[block.eventsKey])
          ? (record[block.eventsKey] as DetailActivityEvent[])
          : [];
        return (
          <DetailActivityTimeline
            key={block.id}
            title={block.title}
            events={events}
            allowComments={block.allowComments !== false && !effectivePrint}
            onAddComment={onAddComment}
          />
        );
      }

      case 'attachment-gallery': {
        const files = Array.isArray(record[block.filesKey])
          ? (record[block.filesKey] as Array<{ id?: string; name: string; size?: string }>)
          : [];
        return (
          <div
            key={block.id}
            className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-4 space-y-2"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--uie-text-secondary)]">
              {block.title ?? 'Attachments'}
            </h3>
            <div className="flex flex-wrap gap-2">
              {files.map((f, i) => (
                <div
                  key={f.id ?? i}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/60 text-xs"
                >
                  <FileText className="w-3.5 h-3.5 text-[var(--uie-accent-primary)]" />
                  <span className="font-medium text-[var(--uie-text-primary)]">{f.name}</span>
                  {f.size && <Badge tone="neutral">{f.size}</Badge>}
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'version-diff': {
        const left = (record[block.leftRecordKey] as Record<string, unknown>) ?? {};
        const right = (record[block.rightRecordKey] as Record<string, unknown>) ?? {};
        const diffs = computeRecordFieldDiffs(left, right);
        const displayed = changedDiffsOnly ? diffs.filter((d) => d.changed) : diffs;
        return (
          <div
            key={block.id}
            className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-4 space-y-2 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--uie-text-secondary)]">
                {block.title ?? 'Revision Comparison'}
              </h3>
              <EngineButton
                onClick={() => setChangedDiffsOnly((p) => !p)}
                className="px-2 py-0.5 rounded bg-[var(--uie-bg-subtle)] text-[11px] font-semibold text-[var(--uie-accent-primary)]"
              >
                {changedDiffsOnly ? 'Show All Fields' : 'Changed Only'}
              </EngineButton>
            </div>
            <div className="divide-y divide-[var(--uie-border-subtle)]">
              {displayed.map((d) => (
                <div key={d.field} className="py-1.5 grid grid-cols-3 gap-2">
                  <span className="font-semibold text-[var(--uie-text-primary)]">{d.label}</span>
                  <span className="font-mono text-[var(--uie-text-muted)]">
                    {String(d.before ?? '—')}
                  </span>
                  <span
                    className={`font-mono ${
                      d.changed ? 'text-[var(--uie-accent-primary)] font-bold' : 'text-[var(--uie-text-secondary)]'
                    }`}
                  >
                    {String(d.after ?? '—')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'embedded-form': {
        const embeddedStore = new FormStore({ ...block.schema, initialValues: record });
        return (
          <div
            key={block.id}
            className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-4 space-y-2"
          >
            {block.title && (
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--uie-text-secondary)]">
                {block.title}
              </h3>
            )}
            <FormRenderer schema={block.schema} store={embeddedStore} />
          </div>
        );
      }
    }
  };

  const activeTab = schema.tabs?.find((t) => t.id === activeTabId) ?? schema.tabs?.[0];

  return (
    <div
      data-print-mode={effectivePrint ? 'true' : 'false'}
      onScroll={(e) => {
        if (schema.hero.collapseOnScroll) {
          setCompactHero(e.currentTarget.scrollTop > 40);
        }
      }}
      className={`rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-canvas)] overflow-hidden relative ${
        effectivePrint ? 'ring-2 ring-[var(--uie-info)]' : ''
      }`}
    >
      {effectivePrint && schema.printConfig?.watermarkTemplate && (
        <div
          aria-hidden="true"
          className="pointer-events-none px-4 py-1 bg-[var(--uie-info-soft)] text-[var(--uie-info)] text-[10px] font-bold uppercase tracking-widest text-center"
        >
          {schema.printConfig.watermarkTemplate}
        </div>
      )}

      <DetailHeroHeader
        schema={schema}
        record={record}
        compact={compactHero}
        hideActions={hideActions}
        permCtx={permCtx}
        hasPrev={hasPrev}
        hasNext={hasNext}
        onPrevRecord={onPrevRecord}
        onNextRecord={onNextRecord}
        onTogglePrint={() => setPrintPreview((p) => !p)}
      />

      <div className="p-4 space-y-4">
        {visibleBanners.map((b) => (
          <Alert key={b.id} tone={b.tone} message={b.message} />
        ))}

        {schema.workflowRibbon && (
          <DetailWorkflowRibbon
            stages={schema.workflowRibbon.stages}
            currentStageId={String(record[schema.workflowRibbon.stageField] ?? '')}
            actions={schema.workflowRibbon.actions}
            record={record}
            hideActions={hideActions}
          />
        )}

        {/* Tabs Navigation */}
        {schema.tabs && schema.tabs.length > 0 && !effectivePrint && (
          <div role="tablist" className="flex flex-wrap gap-1.5 border-b border-[var(--uie-border-subtle)] pb-2">
            {schema.tabs.map((tab) => (
              <EngineButton
                key={tab.id}
                role="tab"
                aria-selected={tab.id === activeTab?.id}
                onClick={() => setActiveTabId(tab.id)}
                className={`px-3 py-1 rounded-[var(--uie-radius-sm)] text-xs font-semibold ${
                  tab.id === activeTab?.id
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                    : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
                }`}
              >
                {tab.label}
              </EngineButton>
            ))}
          </div>
        )}

        {/* Layout Modes */}
        <div
          className={
            schema.layout === 'main-plus-right-rail'
              ? 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start'
              : schema.layout === 'bento-executive'
                ? 'grid grid-cols-1 md:grid-cols-2 gap-4 items-start'
                : 'space-y-4'
          }
        >
          <div className="space-y-4">
            {(schema.mainBlocks ?? []).map(renderBlock)}
            {effectivePrint && schema.printConfig?.expandAllTabs
              ? schema.tabs?.map((t) => (
                  <div key={t.id} className="space-y-3 pt-2 border-t border-[var(--uie-border-subtle)]">
                    <h4 className="text-xs font-bold uppercase text-[var(--uie-text-muted)]">
                      {t.label}
                    </h4>
                    {t.blocks.map(renderBlock)}
                  </div>
                ))
              : activeTab?.blocks.map(renderBlock)}
          </div>

          {schema.layout === 'main-plus-right-rail' && (schema.railBlocks?.length ?? 0) > 0 && (
            <aside className="space-y-4 sticky top-16">
              {schema.railBlocks!.map(renderBlock)}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
