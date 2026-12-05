import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { ScrollRestorationStore } from '../core/engines/scroll-engine/scroll-restoration';
import { StickToBottomController } from '../core/engines/scroll-engine/stick-to-bottom';
import { computeStickyAdjustedScrollTop } from '../core/engines/scroll-engine/scroll-into-view';
import { ScrollArea } from '../react/primitives/ScrollArea';
import {
  computeNextSwitchValue,
  resolveSwitchDrag,
  resolveSwitchGroupSummary,
  resolveSwitchVisualState,
} from '../core/engines/selection-engine/switch-engine';
import { SwitchField } from '../react/fields/switch/SwitchField';
import { SwitchGroup } from '../react/fields/switch/SwitchGroup';
import { FieldRenderer } from '../react/fields/FieldRenderer';
import { FormStore } from '../core/engines/form-engine/form-store';
import type { FormSchema } from '../core/schemas/form.schema';
import {
  computeTimeDuration,
  parseFlexibleTime,
  shiftEndPreservingDuration,
} from '../core/engines/temporal-engine/time-ux';
import { TimePickerPanel } from '../react/fields/temporal/TimePickerPanel';
import { TemporalSegmentInput } from '../react/fields/temporal/TemporalSegmentInput';
import {
  computeSparseTableDelta,
  evaluateColumnBalance,
  findCompositeDuplicates,
  mapPositionalBePathToRowId,
  parseSpreadsheetClipboard,
} from '../core/engines/table-form-engine/table-form-core';
import { computeDragFillValues } from '../core/engines/table-form-engine/cell-navigation';
import { TableFormField } from '../react/table-form/TableFormField';
import type { QuestionnaireSchema } from '../core/schemas/questionnaire.schema';
import {
  expandSectionsWithLoops,
  lintBranchingDag,
  resolveQuestionOptions,
} from '../core/engines/questionnaire-engine/branching-engine';
import { resolvePipedText } from '../core/engines/questionnaire-engine/piping-engine';
import { evaluateQuestionnaireScore } from '../core/engines/questionnaire-engine/scoring-engine';
import { aggregateQuestionnaireResponses } from '../core/engines/questionnaire-engine/analytics-aggregator';
import {
  QuestionnaireBuilder,
  QuestionnaireRunner,
  QuestionnaireAnalyticsDeck,
} from '../plugins/questionnaire';

describe('All 5 Enterprise UI-Engine Subsystems Verification', () => {
  afterEach(() => {
    cleanup();
  });

  // ---------------------------------------------------------------------------
  // 1. SCROLL ENGINE & SCROLL AREA
  // ---------------------------------------------------------------------------
  it('supports scroll restoration LRU, stick-to-bottom tailing, sticky inset scroll, and ScrollArea attributes', () => {
    const lru = new ScrollRestorationStore(10);
    for (let i = 1; i <= 12; i++) lru.save(`tab-${i}`, i * 100, 0);
    expect(lru.size()).toBe(10);
    expect(lru.get('tab-1')).toBeUndefined();
    expect(lru.get('tab-12')?.top).toBe(1200);

    const tail = new StickToBottomController(24);
    expect(tail.onContentAppended().shouldAutoScroll).toBe(true);
    expect(tail.onScroll({ scrollTop: 100, scrollHeight: 800, clientHeight: 400 }).pinned).toBe(false);
    expect(tail.onContentAppended().hasUnreadBelow).toBe(true);
    tail.jumpToBottom();
    expect(tail.getState().pinned).toBe(true);

    expect(
      computeStickyAdjustedScrollTop({
        container: { top: 100, bottom: 500 },
        target: { top: 140, bottom: 200 },
        currentScrollTop: 50,
        safeTopInsetPx: 20,
      })
    ).toBeNull();
    expect(
      computeStickyAdjustedScrollTop({
        container: { top: 100, bottom: 500 },
        target: { top: 90, bottom: 130 },
        currentScrollTop: 50,
        safeTopInsetPx: 24,
      })
    ).toBe(16);

    const { container } = render(
      <UIControlProvider config={uiControlConfig}>
        <ScrollArea preset="micro" tone="inverse" stableGutter>
          <div>Scrollable content</div>
        </ScrollArea>
      </UIControlProvider>
    );
    const viewport = container.querySelector('[data-uie-scroll-viewport="true"]');
    expect(viewport).toHaveAttribute('data-uie-scrollbar', 'micro');
    expect(viewport).toHaveAttribute('data-uie-scroll-tone', 'inverse');
    expect(viewport).toHaveAttribute('data-uie-scroll-gutter', 'stable');
  });

  // ---------------------------------------------------------------------------
  // 2. SWITCH ENGINE, 7 VARIANTS, SAFETY GUARDS & SWITCH GROUP
  // ---------------------------------------------------------------------------
  it('handles non-boolean codecs, tri-state cycles, RTL drag-scrub, SwitchGroup, confirm guard & detail mode', () => {
    const codec = { checkedValue: 'Y', uncheckedValue: 'N', indeterminateValue: null };
    expect(resolveSwitchVisualState('Y', codec, true)).toBe('on');
    expect(resolveSwitchVisualState(null, codec, true)).toBe('indeterminate');
    expect(computeNextSwitchValue('off', codec, true).nextState).toBe('indeterminate');
    expect(computeNextSwitchValue('indeterminate', codec, true).nextValue).toBe('Y');

    expect(
      resolveSwitchDrag({ startState: 'off', deltaX: -18, travelPx: 20, isRtl: true }).snappedState
    ).toBe('on');

    const groupSum = resolveSwitchGroupSummary(
      false,
      { sms: true, email: true },
      'soft-suspend'
    );
    expect(groupSum.activeCount).toBe(0);
    expect(groupSum.effectiveChildren.sms).toEqual({ checked: true, suspended: true });

    const schema: FormSchema = {
      id: 'switch-suite',
      initialValues: { autoPost: 'N' },
      layout: [
        {
          kind: 'field',
          name: 'autoPost',
          type: 'switch',
          label: 'Auto-Post Ledger',
          switchConfig: {
            variant: 'setting-row',
            checkedValue: 'Y',
            uncheckedValue: 'N',
            onLabel: 'ACTIVE',
            offLabel: 'PAUSED',
            safetyGuard: {
              mode: 'confirm',
              direction: 'on',
              confirmTitle: 'Enable Auto-Post?',
              confirmMessage: 'Vouchers will post automatically.',
            },
            revealFields: [
              { kind: 'field', name: 'clearingAccount', type: 'text', label: 'Clearing Account' },
            ],
          },
        },
      ],
    };

    const store = new FormStore(schema);
    render(
      <UIControlProvider config={uiControlConfig}>
        <FieldRenderer
          field={schema.layout[0] as any}
          path="autoPost"
          store={store}
        />
      </UIControlProvider>
    );

    fireEvent.click(screen.getByRole('switch', { name: /Auto-Post Ledger/i }));
    // Confirm dialog intercepts transition until confirmed
    expect(store.getFieldValue('autoPost')).toBe('N');
    expect(screen.getByText('Enable Auto-Post?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    expect(store.getFieldValue('autoPost')).toBe('Y');
    expect(screen.getByLabelText(/Clearing Account/i)).toBeInTheDocument();

    cleanup();

    // Standalone SwitchGroup test
    const onMaster = vi.fn();
    const onChild = vi.fn();
    render(
      <UIControlProvider config={uiControlConfig}>
        <SwitchGroup
          title="Clinical Alerts"
          masterEnabled={true}
          onMasterChange={onMaster}
          values={{ critical: true, billing: false }}
          onChildChange={onChild}
          items={[
            { key: 'critical', label: 'Critical Vitals' },
            { key: 'billing', label: 'Billing Reminders' },
          ]}
        />
      </UIControlProvider>
    );
    expect(screen.getByText('1 / 2 enabled')).toBeInTheDocument();

    // Detail badge check
    cleanup();
    render(
      <UIControlProvider config={uiControlConfig}>
        <SwitchField label="Audit Lock" checked={true} displayMode="detail" onLabel="Locked" />
      </UIControlProvider>
    );
    expect(screen.getByTestId('switch-detail-pill')).toHaveTextContent('Locked');
  });

  // ---------------------------------------------------------------------------
  // 3. DATETIME & TIME UX UPGRADE
  // ---------------------------------------------------------------------------
  it('parses shorthand times, overnight shift durations, duration lock & 4 time picker UI modes', () => {
    expect(parseFlexibleTime('2:30p')).toEqual({ hours: 14, minutes: 30, seconds: 0 });
    expect(parseFlexibleTime('1430')).toEqual({ hours: 14, minutes: 30, seconds: 0 });
    expect(parseFlexibleTime('eod')).toEqual({ hours: 17, minutes: 0, seconds: 0 });

    const shiftDur = computeTimeDuration(
      { hours: 22, minutes: 0, seconds: 0 },
      { hours: 6, minutes: 0, seconds: 0 },
      true
    );
    expect(shiftDur?.label).toBe('8h (+1d)');

    const shifted = shiftEndPreservingDuration(
      { hours: 9, minutes: 0, seconds: 0 },
      { hours: 9, minutes: 45, seconds: 0 },
      { hours: 11, minutes: 15, seconds: 0 },
      true
    );
    expect(shifted.nextEnd.hours).toBe(12);
    expect(shifted.nextEnd.minutes).toBe(0);

    // Interactive TimePickerPanel across shorthand + 4 views
    const onTimeChange = vi.fn();
    render(
      <UIControlProvider config={uiControlConfig}>
        <TimePickerPanel value="09:00" onChange={onTimeChange} allowModeSwitch />
      </UIControlProvider>
    );

    const quickInput = screen.getByLabelText('Quick time shorthand');
    fireEvent.change(quickInput, { target: { value: '2:45p' } });
    fireEvent.click(screen.getByRole('button', { name: /Apply parsed time 14:45/i }));
    expect(onTimeChange).toHaveBeenLastCalledWith('14:45');

    fireEvent.click(screen.getByRole('tab', { name: 'Slots' }));
    expect(screen.getByRole('button', { name: 'Afternoon' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Drum' }));
    expect(within(screen.getByRole('listbox', { name: 'Minute' })).getAllByRole('option')).toHaveLength(60);

    fireEvent.click(screen.getByRole('tab', { name: 'Dial' }));
    expect(screen.getByRole('button', { name: 'Reset clock to 09:00' })).toBeInTheDocument();

    cleanup();

    // TimeRangeDurationBar inside TemporalSegmentInput
    function TimeRangeHarness() {
      const [val, setVal] = useState<unknown>({ start: '22:00', end: '06:00' });
      return (
        <UIControlProvider config={uiControlConfig}>
          <TemporalSegmentInput
            field={{
              kind: 'field',
              name: 'nightShift',
              type: 'time-range',
              label: 'Night Shift',
              temporalConfig: { preserveDurationOnStartChange: true, allowOvernightShift: true },
            }}
            path="nightShift"
            value={val}
            onChange={setVal}
            onBlur={() => {}}
            disabled={false}
            readOnly={false}
            hasError={false}
            variantClass="uie-input-base uie-input-md uie-input-outlined"
            inputId="night-shift-input"
          />
        </UIControlProvider>
      );
    }
    render(<TimeRangeHarness />);
    expect(screen.getByText('8h (+1d)')).toBeInTheDocument();
  });

  // ---------------------------------------------------------------------------
  // 4. ENTERPRISE TABLEFORM ENGINE & GRID
  // ---------------------------------------------------------------------------
  it('computes BigInt balance, sparse delta, TSV paste, drag-fill, and parent totals sync in TableFormField', () => {
    expect(
      evaluateColumnBalance(
        [
          { _rowId: 'r1', _status: 'synced', data: { debit: '100.10', credit: '0' } },
          { _rowId: 'r2', _status: 'synced', data: { debit: '0', credit: '100.10' } },
        ],
        'debit',
        'credit'
      ).isBalanced
    ).toBe(true);

    expect(
      findCompositeDuplicates(
        [
          { _rowId: 'r1', _status: 'new', data: { itemId: 'A', batch: 'B1' } },
          { _rowId: 'r2', _status: 'new', data: { itemId: 'A', batch: 'B1' } },
        ],
        [['itemId', 'batch']]
      ).length
    ).toBe(1);

    const delta = computeSparseTableDelta(
      [{ id: 1, qty: 2 }, { id: 2, qty: 5 }],
      [{ _rowId: 'a', _status: 'modified', data: { id: 1, qty: 4 } }, { _rowId: 'b', _status: 'new', data: { qty: 1 } }]
    );
    expect(delta.updated).toEqual([{ id: 1, patch: { qty: 4 } }]);
    expect(delta.deleted).toEqual([2]);
    expect(delta.created).toEqual([{ qty: 1 }]);

    expect(parseSpreadsheetClipboard('SKU-1\t3\t10\nSKU-2\t2\t5')).toEqual([
      ['SKU-1', '3', '10'],
      ['SKU-2', '2', '5'],
    ]);
    expect(mapPositionalBePathToRowId('lines[1].qty', 'lines', ['r0', 'r1'])).toBe('lines.r1.qty');
    expect(computeDragFillValues('Batch-001', 2, { incrementSeries: true })).toEqual([
      'Batch-002',
      'Batch-003',
    ]);

    const schema: FormSchema = {
      id: 'journal-voucher',
      initialValues: {
        lines: [
          { account: 'Cash', debit: 500, credit: 0 },
        ],
      },
      layout: [
        {
          kind: 'field',
          name: 'lines',
          type: 'table-form',
          label: 'Journal Entries',
          tableFormConfig: {
            editMode: 'always-inline',
            balanceRules: [{ leftField: 'debit', rightField: 'credit', allowAutoBalanceLine: true }],
            syncTotalsToParent: {
              totalDebit: { column: 'debit', aggregate: 'sum' },
            },
            columns: [
              { name: 'account', type: 'text', label: 'Account' },
              { name: 'debit', type: 'currency', label: 'Debit', aggregate: 'sum', defaultValue: 0 },
              { name: 'credit', type: 'currency', label: 'Credit', aggregate: 'sum', defaultValue: 0 },
            ],
          },
        },
      ],
    };

    const store = new FormStore(schema);
    render(
      <UIControlProvider config={uiControlConfig}>
        <FieldRenderer field={schema.layout[0] as any} path="lines" store={store} />
      </UIControlProvider>
    );

    expect(screen.getByText(/Out of balance by 500.00/i)).toBeInTheDocument();
    expect(store.getFieldValue('totalDebit')).toBe(500);

    fireEvent.click(screen.getByRole('button', { name: 'Add Balancing Line' }));
    expect(screen.getByText(/Balanced \(debit = 500\.00, credit = 500\.00\)/i)).toBeInTheDocument();

    // Standalone TableFormField + drag-fill check
    cleanup();
    const onStandaloneChange = vi.fn();
    render(
      <UIControlProvider config={uiControlConfig}>
        <TableFormField
          value={[
            { sku: 'A-1', qty: 2 },
            { sku: 'A-2', qty: 0 },
          ]}
          onChange={onStandaloneChange}
          config={{
            enableDragFill: true,
            columns: [
              { name: 'sku', type: 'text', label: 'SKU' },
              { name: 'qty', type: 'number', label: 'Qty' },
            ],
          }}
        />
      </UIControlProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Fill down Qty from row 1' }));
    expect(onStandaloneChange).toHaveBeenCalledWith(
      [
        { sku: 'A-1', qty: 2 },
        { sku: 'A-2', qty: 2 },
      ],
      { discrete: true }
    );
  });

  // ---------------------------------------------------------------------------
  // 5. ERP QUESTIONNAIRE ENGINE, STUDIO & RUNNER
  // ---------------------------------------------------------------------------
  it('evaluates piping, carryForward, Loop & Merge, N/A scoring, k-anonymity analytics & 4-mode Builder/Runner', () => {
    const qSchema: QuestionnaireSchema = {
      id: 'audit_v1',
      version: 1,
      status: 'draft',
      title: 'Hospital Ward Readiness Audit',
      defaultLayout: 'audit-split',
      anonymity: { mode: 'anonymous', minKAnonymity: 3 },
      scoringConfig: {
        mode: 'percentage',
        showLiveScoreToRespondent: true,
        bands: [
          { id: 'pass', label: 'Compliant', minScore: 80, maxScore: 100, tone: 'success' },
          { id: 'fail', label: 'CAPA Needed', minScore: 0, maxScore: 79, tone: 'danger', triggerActionId: 'spawn_capa' },
        ],
      },
      sections: [
        {
          id: 'sec1',
          title: 'Equipment Selection',
          questions: [
            {
              id: 'q_units',
              type: 'multi-choice',
              prompt: 'Select audited units for {{subject.hospital}}',
              options: [
                { id: 'icu', value: 'icu', label: 'ICU' },
                { id: 'er', value: 'er', label: 'Emergency Room' },
                { id: 'none', value: 'none', label: 'None', isExclusive: true, pinPosition: 'bottom' },
              ],
            },
            {
              id: 'q_safety',
              type: 'audit-tristate',
              prompt: 'Emergency crash cart checked?',
              scoring: { enabled: true, maxPoints: 10, dimensions: ['safety'] },
              options: [
                { id: 'pass', value: 'pass', label: 'Pass', weight: 10 },
                {
                  id: 'fail',
                  value: 'fail',
                  label: 'Fail',
                  weight: 0,
                  requireFollowUp: { comment: true, evidenceFile: true },
                  triggers: { spawnCapa: true },
                },
                { id: 'na', value: 'na', label: 'N/A', weight: 0, excludeFromDenominator: true, pinPosition: 'bottom' },
              ],
            },
            {
              id: 'q_follow',
              type: 'single-choice',
              prompt: 'Follow-up priority',
              carryForward: { fromQuestionId: 'q_units', mode: 'selected' },
            },
          ],
        },
        {
          id: 'sec_loop',
          title: 'Unit Loop',
          loopForEachSelected: {
            sourceQuestionId: 'q_units',
            titleTemplate: 'Inspect {{loopItem.label}}',
          },
          questions: [
            { id: 'q_unit_ready', type: 'likert', prompt: 'Readiness for {{loopItem.label}}', scoring: { enabled: true, maxPoints: 5 } },
          ],
        },
      ],
    };

    const answers = { q_units: ['icu'], q_safety: 'na', q_unit_ready__icu: 5 };
    expect(
      resolvePipedText(qSchema.sections[0].questions[0].prompt, {
        answers,
        subject: { hospital: 'St. Jude' },
      })
    ).toBe('Select audited units for St. Jude');

    const expanded = expandSectionsWithLoops(qSchema, answers);
    expect(expanded.map((e) => e.title)).toEqual(['Equipment Selection', 'Inspect ICU']);

    const carried = resolveQuestionOptions(qSchema.sections[0].questions[2], {
      q_units: qSchema.sections[0].questions[0],
    }, answers);
    expect(carried.map((o) => o.value)).toEqual(['icu']);

    // q_safety answered 'na' -> excluded from denominator -> 100% from q_unit_ready__icu (5/5)
    const score = evaluateQuestionnaireScore(qSchema, answers);
    expect(score.percentage).toBe(100);
    expect(score.matchedBand?.label).toBe('Compliant');
    expect(lintBranchingDag(qSchema).edges.length).toBeGreaterThan(0);

    // k-Anonymity aggregation check (ICU=2 < minK=3 -> suppressed)
    const report = aggregateQuestionnaireResponses(qSchema, [
      { id: '1', groupKey: 'ICU', answers: { q_safety: 'pass' } },
      { id: '2', groupKey: 'ICU', answers: { q_safety: 'fail' } },
    ]);
    expect(report.groupBreakdowns[0].suppressedForKAnonymity).toBe(true);

    // Render QuestionnaireBuilder + switch modes + Publish v1.0 -> Fork v2 Draft
    render(
      <UIControlProvider config={uiControlConfig}>
        <QuestionnaireBuilder initialSchema={qSchema} />
      </UIControlProvider>
    );
    fireEvent.click(screen.getByRole('tab', { name: /Branching Map/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Scoring & Triggers/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Translations & Publish/i }));
    fireEvent.click(screen.getByRole('button', { name: /Publish v1\.0/i }));
    expect(screen.getByRole('button', { name: /Fork v2 Draft/i })).toBeInTheDocument();

    cleanup();

    // Render QuestionnaireRunner -> click Fail -> expands root cause + CAPA badge
    render(
      <UIControlProvider config={uiControlConfig}>
        <QuestionnaireRunner schema={qSchema} layoutOverride="audit-split" />
      </UIControlProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: /B\s*Fail/i }));
    expect(screen.getByText('CAPA')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Explain root cause/i)).toBeInTheDocument();

    cleanup();
    render(
      <UIControlProvider config={uiControlConfig}>
        <QuestionnaireAnalyticsDeck
          schema={qSchema}
          submissions={[
            { id: '1', groupKey: 'Ward-A', answers: { q_safety: 'pass' } },
            { id: '2', groupKey: 'Ward-A', answers: { q_safety: 'fail' } },
          ]}
        />
      </UIControlProvider>
    );
    expect(screen.getByText(/Suppressed \(k-anonymity\)/i)).toBeInTheDocument();
  });
});
