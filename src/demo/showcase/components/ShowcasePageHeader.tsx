import React from 'react';
import { SlidersHorizontal, Sparkles } from 'lucide-react';
import type {
  CardSurface,
  DensityLevel,
  InputVariant,
  LabelPlacement,
} from '../../../ui-engine/core/engines/control-engine/types';
import { useUIControl } from '../../../ui-engine/react/providers/UIControlProvider';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { EngineButton } from '../../../ui-engine/react/primitives/Button';
import type { ShowcaseRouteId } from '../showcase.data';
import { SHOWCASE_SKINS, type ShowcaseSkinId } from '../showcase.config';

export interface RouteHeroMeta {
  suiteNo: string;
  category: string;
  title: string;
  subtitle: string;
  highlights: string[];
}

export const SHOWCASE_ROUTE_META: Record<ShowcaseRouteId, RouteHeroMeta> = {
  'executive-overview': {
    suiteNo: 'SUITE 01 / 10',
    category: 'Telemetry & Overlays',
    title: 'Executive Command Cockpit & Notification Matrix',
    subtitle: 'CVD-aware multi-series OKLCH charts, drag-resize DashboardCanvas, 5-variant Alert system, Toast queue with deduplication & undo, DocumentViewerDrawer, and Loading FSM.',
    highlights: ['DashboardCanvas', 'CVD Safe', 'Alert + Toast', 'DocViewer'],
  },
  'erp-ledger': {
    suiteNo: 'SUITE 02 / 10',
    category: 'Financial Engine',
    title: 'Enterprise General Ledger & BigInt Treasury Control',
    subtitle: 'Multi-mode pagination (Numbered, Cursor, Compact, Infinite), live PII masking strategies, protocol adapter switcher, expandable sub-ledger rows, and CSV/TSV ImportWizardModal.',
    highlights: ['BigInt Totals', 'Masking', 'Saved Views', 'ImportWizard'],
  },
  'forms-media': {
    suiteNo: 'SUITE 03 / 10',
    category: 'Forms, Validation & Biometrics',
    title: 'Custom Inputs, FK Locks, TableForm, Webcam & Ink Engine',
    subtitle: 'Customize every input variant, label mode, & padding live. Features FK selectionBindings locks, BE 422 ErrorStepper hydration, 409 Conflict Merge, Draft Auto-Save, Webcam Crop & Calligraphic Ink.',
    highlights: ['5 Input Styles', 'BE 422 / 409', 'Webcam Crop', 'SVG Ink'],
  },
  'record-360': {
    suiteNo: 'SUITE 04 / 10',
    category: '360° Record & ABAC',
    title: 'Unified Entity Projection, ABAC Personas & Approval Chains',
    subtitle: 'Switch between Standalone 360° Detail, Unified Edit Form, and Quick Drawer views with live Role-Based permission checks, audited tax-ID reveal, diffs & sequential SLAs.',
    highlights: ['EntitySchema', 'ABAC Guard', 'PHI Reveal', 'ApprovalFlow'],
  },
  'canvas-suite': {
    suiteNo: 'SUITE 05 / 10',
    category: 'Spatial Graph Engine',
    title: '60 FPS Quadtree Workflow, Org Tree & 500-Node Stress Engine',
    subtitle: 'Hardware-accelerated pan/zoom, automatic LOD scaling, live Bezier/Smooth-Step/Orthogonal edge routing, hierarchy reparenting, and a live 500-node Canvas 2D hybrid edge benchmark.',
    highlights: ['Quadtree Cull', 'LOD Tiers', 'DAG + TidyTree', '500 Nodes'],
  },
  'drive-repository': {
    suiteNo: 'SUITE 06 / 10',
    category: 'Virtualized Hierarchy',
    title: 'Multi-Column Drive Repository & Encrypted Vault Tree',
    subtitle: 'Virtual window rendering with async remote lazy-loading folders, Drive-Table vs Compact-Tree view toggle, inline rename, drag-and-drop drop-into validation, and SHA-256 doc preview.',
    highlights: ['Lazy Async', 'Drive Table', 'DnD Guards', 'Vault Lock'],
  },
  'questionnaire-suite': {
    suiteNo: 'SUITE 07 / 10',
    category: 'Audits & Surveys',
    title: 'Scored Compliance Questionnaire, 4-Mode Studio & Analytics',
    subtitle: 'Multi-layout runner (Audit Split, Conversational, Stepper), loop-for-each ward expansion, critical auto-fail CAPA triggers, 4-mode authoring studio, and real-time cohort analytics.',
    highlights: ['CAPA Rules', 'DAG Loops', 'Multi-Actor', 'Analytics'],
  },
  'plugins-studio': {
    suiteNo: 'SUITE 08 / 10',
    category: 'Scheduling & Low-Code',
    title: 'Kanban Pipelines, 3 Scheduler Engines & Visual Schema Studio',
    subtitle: 'Switch seamlessly across Drag-and-Drop Kanban, Resource Timeline Calendar, Monthly Milestone Calendar, Multi-Resource BookingScheduler, and embedded low-code Form/Table Schema Studio.',
    highlights: ['Kanban DnD', '3 Schedulers', 'Booking Flow', 'TS Export'],
  },
  'security-auth': {
    suiteNo: 'SUITE 09 / 10',
    category: 'Zero-Trust & Hotkeys',
    title: 'Enterprise SignInPortal, Session Lock & Keymap Trie Registry',
    subtitle: 'Full split-panel authentication with Caps Lock warnings, passkey/SSO actions, live Session Lock overlay isolating shortcuts, and multi-key chord bindings inspector.',
    highlights: ['SignInPage', 'Session Lock', 'Keymap Trie', 'Chord Stacks'],
  },
  'engine-lab': {
    suiteNo: 'SUITE 10 / 10',
    category: 'Core Primitives Lab',
    title: 'OKLCH 12-Step Token Solver, Backend Codecs & Magic-Byte Firewall',
    subtitle: 'Interactive inspector for OKLCH uniform luminance ramps, APCA Lc & WCAG contrast grading, DRF/FastAPI/GraphQL error normalizers, and binary executable magic-byte blocking.',
    highlights: ['OKLCH Scale', 'APCA Solver', '3 Wire Codecs', 'Magic Bytes'],
  },
  'universal-components': {
    suiteNo: 'SUITE 11 / 11',
    category: 'Reusable Components',
    title: 'Universal Workflows, Segments & Event History',
    subtitle: 'Configure reusable components for any project with host supplied fields, records, permissions, and data adapters.',
    highlights: ['Segment Builder', 'Approval Queue', 'Activity Feed', 'Neutral Schemas'],
  },
  'maps-suite': {
    suiteNo: 'SPATIAL / 01',
    category: 'Maps & Location Services',
    title: 'Maps, Routes & Real Location Search',
    subtitle: 'Separate views for location exploration, route testing, live field tracking, and property address search.',
    highlights: ['Map providers', 'Manual route endpoints', 'Live tracking', 'Address autofill'],
  },
};

export const ShowcasePageHeader: React.FC<{
  routeId: ShowcaseRouteId;
  skinId: ShowcaseSkinId;
  onOpenControls: () => void;
}> = ({ routeId, skinId, onOpenControls }) => {
  const { resolved, updateRuntimeConfig } = useUIControl();
  const meta = SHOWCASE_ROUTE_META[routeId];
  const skin = SHOWCASE_SKINS[skinId];

  return (
    <section
      className="mb-5 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] overflow-hidden shadow-[var(--uie-shadow-sm)]"
      style={{ backgroundImage: skin.heroGradient }}
    >
      <div className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-4xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="primary">{meta.suiteNo}</Badge>
              <Badge tone="neutral">{meta.category}</Badge>
              {meta.highlights.map((tag) => (
                <span
                  key={tag}
                  className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--uie-bg-surface)]/80 border border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)]"
                >
                  {tag}
                </span>
              ))}
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--uie-text-primary)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--uie-accent-primary)] shrink-0" />
              {meta.title}
            </h1>
            <p className="text-xs text-[var(--uie-text-secondary)] leading-relaxed">
              {meta.subtitle}
            </p>
          </div>

          <EngineButton
            onClick={onOpenControls}
            className="px-3 py-1.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]/90 hover:bg-[var(--uie-bg-hover)] text-xs font-semibold text-[var(--uie-text-primary)] inline-flex items-center gap-1.5 shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--uie-accent-primary)]" />
            Customize Engine
          </EngineButton>
        </div>

        {/* App-Wide Live Input, Label, Card Surface & Density Customizer Strip */}
        <div className="pt-2.5 border-t border-[var(--uie-border-subtle)]/70 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-bold uppercase tracking-wider text-[10px] text-[var(--uie-text-muted)] mr-1">
              Inputs:
            </span>
            {(['filled', 'outlined', 'underlined', 'glass', 'brutal', 'dotted'] as InputVariant[]).map((v) => (
              <EngineButton
                key={v}
                onClick={() => updateRuntimeConfig({ forms: { inputVariant: v } })}
                className={`px-2 py-0.5 rounded font-mono transition-colors ${
                  resolved.forms.inputVariant === v
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-semibold'
                    : 'bg-[var(--uie-bg-surface)]/80 border border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                }`}
              >
                {v}
              </EngineButton>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="font-bold uppercase tracking-wider text-[10px] text-[var(--uie-text-muted)] mr-1">
              Labels:
            </span>
            {(['top', 'left-inline', 'floating'] as LabelPlacement[]).map((lp) => (
              <EngineButton
                key={lp}
                onClick={() => updateRuntimeConfig({ forms: { labelPlacement: lp } })}
                className={`px-2 py-0.5 rounded font-mono transition-colors ${
                  resolved.forms.labelPlacement === lp
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-semibold'
                    : 'bg-[var(--uie-bg-surface)]/80 border border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                }`}
              >
                {lp}
              </EngineButton>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="font-bold uppercase tracking-wider text-[10px] text-[var(--uie-text-muted)] mr-1">
              Cards:
            </span>
            {(['elevated', 'bordered', 'glass'] as CardSurface[]).map((cs) => (
              <EngineButton
                key={cs}
                onClick={() => updateRuntimeConfig({ components: { cardSurface: cs } })}
                className={`px-2 py-0.5 rounded font-mono transition-colors ${
                  resolved.components.cardSurface === cs
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-semibold'
                    : 'bg-[var(--uie-bg-surface)]/80 border border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                }`}
              >
                {cs}
              </EngineButton>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="font-bold uppercase tracking-wider text-[10px] text-[var(--uie-text-muted)] mr-1">
              Density:
            </span>
            {(['compact', 'comfortable', 'spacious'] as DensityLevel[]).map((dn) => (
              <EngineButton
                key={dn}
                onClick={() => updateRuntimeConfig({ tokens: { density: dn } })}
                className={`px-2 py-0.5 rounded font-mono transition-colors ${
                  resolved.tokens.density === dn
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-semibold'
                    : 'bg-[var(--uie-bg-surface)]/80 border border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                }`}
              >
                {dn}
              </EngineButton>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
