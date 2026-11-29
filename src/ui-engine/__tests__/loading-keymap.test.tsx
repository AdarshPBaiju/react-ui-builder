import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LoadingFsm } from '../core/engines/loading-engine/loading-fsm';
import { planFormSkeleton } from '../core/engines/loading-engine/skeleton-planner';
import { defineForm } from '../core/schemas/builders';
import { KeymapProvider, useKeybinding } from '../react/keymap/KeymapProvider';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';

describe('Loading FSM, AutoSkeleton & Keymap Engine', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('prevents skeleton flicker on fast loads and holds for minDurationMs once shown', () => {
    vi.useFakeTimers();
    const fsm = new LoadingFsm({ delayMs: 150, minDurationMs: 300, slowThresholdMs: 4000, stallThresholdMs: 12000 });

    fsm.start();
    expect(fsm.getPhase()).toBe('delaying');
    vi.advanceTimersByTime(100);
    fsm.finish();
    expect(fsm.getPhase()).toBe('ready'); // Never flashed skeleton!

    fsm.start();
    vi.advanceTimersByTime(160);
    expect(fsm.getPhase()).toBe('skeleton');
    fsm.finish();
    expect(fsm.getPhase()).toBe('skeleton'); // Still holding until 300ms elapsed
    vi.advanceTimersByTime(310);
    expect(fsm.getPhase()).toBe('ready');
    fsm.destroy();
  });

  it('generates zero-CLS AutoSkeleton plans directly from FormSchema', () => {
    const form = defineForm({
      id: 'sk-form',
      layout: [
        { kind: 'field', name: 'title', type: 'text', label: 'Title', colSpan: 6 },
        { kind: 'field', name: 'notes', type: 'textarea', label: 'Notes', colSpan: 12 },
      ],
    });
    const plan = planFormSkeleton(form);
    expect(plan).toHaveLength(2);
    expect(plan[0]).toMatchObject({ kind: 'input', colSpan: 6 });
    expect(plan[1]).toMatchObject({ kind: 'textarea', colSpan: 12 });
  });

  it('dispatches sequential key chords (g d) and traps overlay scopes cleanly', () => {
    const onDashboardChord = vi.fn();
    const onTableShortcut = vi.fn();

    const Harness = ({ overlayOpen }: { overlayOpen: boolean }) => {
      useKeybinding('nav-dash', 'g d', onDashboardChord, { scope: 'shell' });
      useKeybinding('table-edit', 'e', onTableShortcut, { scope: 'table' });
      useKeybinding('overlay-close', 'Escape', () => {}, { scope: 'overlay', enabled: overlayOpen });
      return <input aria-label="Editor Input" />;
    };

    const { rerender } = render(
      <UIControlProvider config={uiControlConfig}>
        <KeymapProvider scope="window">
          <Harness overlayOpen={false} />
        </KeymapProvider>
      </UIControlProvider>
    );

    fireEvent.keyDown(document.body, { key: 'g' });
    fireEvent.keyDown(document.body, { key: 'd' });
    expect(onDashboardChord).toHaveBeenCalledTimes(1);

    // Input safety guard blocks single-key shortcut inside <input>
    fireEvent.keyDown(screen.getByLabelText('Editor Input'), { key: 'e' });
    expect(onTableShortcut).not.toHaveBeenCalled();

    // Overlay scope traps lower table scopes
    rerender(
      <UIControlProvider config={uiControlConfig}>
        <KeymapProvider scope="window">
          <Harness overlayOpen={true} />
        </KeymapProvider>
      </UIControlProvider>
    );
    fireEvent.keyDown(document.body, { key: 'e' });
    expect(onTableShortcut).not.toHaveBeenCalled();
  });
});
