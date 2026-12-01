import React, { useMemo, useState } from 'react';
import { AlertOctagon, Eraser, GitMerge, ShieldCheck, Sliders } from 'lucide-react';
import { FormStore } from '../../../ui-engine/core/engines/form-engine/form-store';
import type { AvatarAppearance, FormSchema } from '../../../ui-engine/core/schemas/form.schema';
import type { AvatarShape } from '../../../ui-engine/core/engines/media-engine/avatar-processor';
import { FormRenderer } from '../../../ui-engine/react/form/FormRenderer';
import { ConflictMergeModal } from '../../../ui-engine/react/form/ConflictMergeModal';
import { SwitchField } from '../../../ui-engine/react/fields/switch/SwitchField';
import { SwitchGroup } from '../../../ui-engine/react/fields/switch/SwitchGroup';
import { WebcamAvatarField } from '../../../ui-engine/react/fields/WebcamAvatarField';
import { useUIControl } from '../../../ui-engine/react/providers/UIControlProvider';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { Button, EngineButton } from '../../../ui-engine/react/primitives/Button';
import { StyledSelect } from '../../../ui-engine/react/primitives/StyledSelect';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { useToast } from '../../../ui-engine/react/overlays/ToastCenter';
import { SHOWCASE_ERP_ORDER_FORM } from '../showcase.data';

const CUSTOM_INPUT_GALLERY_SCHEMA: FormSchema = {
  id: 'showcase-custom-input-gallery',
  title: 'Custom Per-Field Input Aesthetics & Focus Ring Overrides',
  description: 'Each field explicitly demonstrates custom visual variants, floating/inline labels, focus ring spacing, and localized masking inside Vanguard ERP 360.',
  submitLabel: 'Verify Input Palette',
  initialValues: {
    inFilled: 'VANGUARD-HQ-88',
    inFloating: 'SOX-COMPLIANT-2026',
    inUnderlined: 'treasury@vanguard.erp',
    inGlass: '$48,500.00',
    inBrutal: 'CRITICAL-LOCK-99',
  },
  layout: [
    {
      kind: 'field',
      name: 'inFilled',
      type: 'text',
      label: 'Filled Tactile Input',
      colSpan: 4,
      uiOverride: { variant: 'filled', size: 'md' },
    },
    {
      kind: 'field',
      name: 'inFloating',
      type: 'text',
      label: 'Floating Label Input',
      colSpan: 4,
      uiOverride: { variant: 'outlined', labelPlacement: 'floating' },
    },
    {
      kind: 'field',
      name: 'inUnderlined',
      type: 'email',
      label: 'Editorial Underlined Email',
      colSpan: 4,
      uiOverride: { variant: 'underlined', size: 'md' },
    },
    {
      kind: 'field',
      name: 'inGlass',
      type: 'text',
      label: 'Frosted Glass Field',
      colSpan: 6,
      uiOverride: { variant: 'glass', size: 'lg' },
    },
    {
      kind: 'field',
      name: 'inBrutal',
      type: 'text',
      label: 'High-Contrast Brutal Token Field',
      colSpan: 6,
      uiOverride: { variant: 'brutal', size: 'md' },
    },
  ],
};

export const ShowcaseFormsView: React.FC = () => {
  const { resolved, updateRuntimeConfig } = useUIControl();
  const { pushToast } = useToast();
  const store = useMemo(() => new FormStore(SHOWCASE_ERP_ORDER_FORM), []);
  const galleryStore = useMemo(() => new FormStore(CUSTOM_INPUT_GALLERY_SCHEMA), []);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [maintenanceOverride, setMaintenanceOverride] = useState(false);

  // SwitchGroup Master / Child Feature Flags state
  const [masterAlerts, setMasterAlerts] = useState(true);
  const [channelFlags, setChannelFlags] = useState<Record<string, boolean>>({
    sms: true,
    webhook: true,
    auditEmail: false,
  });

  // Standalone Webcam Avatar shape demo (Circle vs Square vs Rounded)
  const [avatarShape, setAvatarShape] = useState<AvatarShape>('circle');
  const [avatarLayout, setAvatarLayout] = useState<NonNullable<AvatarAppearance['layout']>>('inline');
  const [avatarSurface, setAvatarSurface] = useState<NonNullable<AvatarAppearance['surface']>>('subtle');
  const [standaloneAvatar, setStandaloneAvatar] = useState<unknown>(null);

  const simulate422Validation = () => {
    const rowIds = store.getSnapshot().values.lines
      ? (store.getSnapshot().values.lines as Array<{ _rowId?: string }>)
          .map((r) => String(r._rowId ?? ''))
          .filter(Boolean)
      : [];

    const issues = store.hydrateBackendError(
      {
        kind: 'validation',
        status: 422,
        code: 'RFC7807_VALIDATION',
        message: 'Backend policy rejected GSTIN & Line Rate outside tolerance.',
        traceId: 'req_tr_99482a',
        fieldErrors: {
          gstin: ['GSTIN checksum mismatch with NSDL Tax Registry (Simulated 422).'],
          tax_rate: ['CapEx surgical SKU requires 18% GST slab instead of 12%.'],
          'lines[0].rate': ['Contract price ceiling exceeded ($220 max on PO contract).'],
        },
        nonFieldErrors: ['Order total exceeds single-approver limit without CFO digital signature.'],
      },
      rowIds.length ? { lines: rowIds } : undefined
    );
    pushToast({
      tone: 'warning',
      title: `Hydrated ${issues.length} backend 422 errors`,
      description: 'See FormErrorSummary & cell-level highlights (edits auto-clear matching BE errors).',
    });
  };

  return (
    <div className="space-y-5">
      {/* Fine-Grained App Input Geometry & Focus Customizer */}
      <Card>
        <div className="space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[var(--uie-text-primary)] inline-flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-[var(--uie-accent-primary)]" />
              Live Input Architecture Controls (Applies to All Form Fields App-Wide)
            </span>
            <Badge tone="primary">
              {resolved.forms.inputVariant} · {resolved.forms.inputSize} · focus={resolved.forms.focusStyle ?? 'single'}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-1">
              <span className="text-[var(--uie-text-muted)] font-semibold">Size:</span>
              {(['xs', 'sm', 'md', 'lg'] as const).map((sz) => (
                <EngineButton
                  key={sz}
                  onClick={() => updateRuntimeConfig({ forms: { inputSize: sz } })}
                  className={`px-2 py-0.5 rounded font-mono ${
                    resolved.forms.inputSize === sz
                      ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                      : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
                  }`}
                >
                  {sz}
                </EngineButton>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[var(--uie-text-muted)] font-semibold">Focus Ring:</span>
              {(['single', 'outer-offset'] as const).map((fs) => (
                <EngineButton
                  key={fs}
                  onClick={() => updateRuntimeConfig({ forms: { focusStyle: fs } })}
                  className={`px-2 py-0.5 rounded font-mono ${
                    (resolved.forms.focusStyle ?? 'single') === fs
                      ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                      : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
                  }`}
                >
                  {fs}
                </EngineButton>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[var(--uie-text-muted)] font-semibold">Pad-X:</span>
              {[10, 14, 18].map((px) => (
                <EngineButton
                  key={px}
                  onClick={() => updateRuntimeConfig({ forms: { inputPaddingX: px } })}
                  className={`px-2 py-0.5 rounded font-mono ${
                    resolved.forms.inputPaddingX === px
                      ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                      : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
                  }`}
                >
                  {px}px
                </EngineButton>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[var(--uie-text-muted)] font-semibold">Required:</span>
              {(['asterisk', 'badge', 'text'] as const).map((reqMode) => (
                <EngineButton
                  key={reqMode}
                  onClick={() => updateRuntimeConfig({ forms: { requiredIndicator: reqMode } })}
                  className={`px-2 py-0.5 rounded font-mono ${
                    resolved.forms.requiredIndicator === reqMode
                      ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                      : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
                  }`}
                >
                  {reqMode}
                </EngineButton>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Top Action Strip: Simulate 422 Validation + 409 Conflict Merge */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--uie-text-secondary)]">
          <Badge tone="success" className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> PII-Safe Draft Auto-Save
          </Badge>
          <span>
            FK locks, Creatable Select, TreeSelect, TableForm BigInt balance, DateTime + Duration-Lock Range, RichText, Webcam Crop &amp; Signature SVG.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="xs"
            variant="soft"
            intent="danger"
            leftIcon={<AlertOctagon className="w-3.5 h-3.5" />}
            onClick={simulate422Validation}
          >
            Simulate BE 422 Validation
          </Button>
          <Button
            size="xs"
            variant="ghost"
            leftIcon={<Eraser className="w-3.5 h-3.5" />}
            onClick={() => store.issueStore.clearAll()}
          >
            Clear Errors
          </Button>
          <Button
            size="xs"
            variant="soft"
            intent="warning"
            leftIcon={<GitMerge className="w-3.5 h-3.5" />}
            onClick={() => setConflictOpen(true)}
          >
            Simulate 409 Conflict Merge
          </Button>
        </div>
      </div>

      {/* Explicit Multi-Variant Custom Input Showcase */}
      <FormRenderer
        schema={CUSTOM_INPUT_GALLERY_SCHEMA}
        store={galleryStore}
        onSubmit={() => {
          pushToast({ tone: 'success', title: 'Custom Input Palette verified cleanly!' });
        }}
      />

      {/* Main Comprehensive Schema Form */}
      <FormRenderer
        schema={SHOWCASE_ERP_ORDER_FORM}
        store={store}
        onSubmit={(payload, meta) => {
          pushToast({
            tone: 'success',
            title: 'Enterprise Order & Compliance Saved',
            description: `Dirty keys submitted: ${Object.keys(meta.dirtyPayload).length} • Total lines: ${Array.isArray(payload.lines) ? payload.lines.length : 0}`,
          });
        }}
      />

      {/* Side-by-Side Standalone SwitchGroup + Configurable Square/Circle Webcam Avatar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SwitchGroup
          title="Telemetry & Escalation Channels (Master Kill-Switch)"
          description="Soft-suspends individual channels when Master disables while preserving state."
          masterEnabled={masterAlerts}
          onMasterChange={setMasterAlerts}
          values={channelFlags}
          onChildChange={(_k, _v, nextAll) => setChannelFlags(nextAll)}
          items={[
            { key: 'sms', label: 'SMS Critical Escalations', description: 'Pager alerts for failed safety checks', intent: 'danger' },
            { key: 'webhook', label: 'ERP Webhook Stream', description: 'Push signed JSON payloads to SAP/Odoo', intent: 'primary' },
            { key: 'auditEmail', label: 'Daily Digest Mailer', description: 'Summary PDF sent at 18:00 UTC', intent: 'success' },
          ]}
        />

        <Card>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--uie-text-primary)]">
                Configurable Avatar Shape + Auto-Compress (60 KB Cap)
              </span>
              <div className="inline-flex items-center gap-1">
                {(['circle', 'square', 'rounded-square'] as AvatarShape[]).map((sh) => (
                  <EngineButton
                    key={sh}
                    onClick={() => setAvatarShape(sh)}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                      avatarShape === sh
                        ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] border-transparent'
                        : 'border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)]'
                    }`}
                  >
                    {sh}
                  </EngineButton>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1"><span className="text-xs text-[var(--uie-text-muted)]">Layout</span>
                <StyledSelect ariaLabel="Avatar layout" value={avatarLayout} onChange={(value) => setAvatarLayout(value as NonNullable<AvatarAppearance['layout']>)}
                  options={['inline', 'stacked', 'centered'].map((value) => ({ value, label: value }))} />
              </div>
              <div className="space-y-1"><span className="text-xs text-[var(--uie-text-muted)]">Surface</span>
                <StyledSelect ariaLabel="Avatar surface" value={avatarSurface} onChange={(value) => setAvatarSurface(value as NonNullable<AvatarAppearance['surface']>)}
                  options={['bordered', 'subtle', 'elevated', 'dashed', 'minimal'].map((value) => ({ value, label: value }))} />
              </div>
            </div>
            <WebcamAvatarField
              appearance={{ layout: avatarLayout, surface: avatarSurface, previewSizePx: 96, buttonSize: 'sm', title: 'Profile photo', description: 'Take a photo or upload an image, then crop it to fit.' }}
              shape={avatarShape}
              targetMaxKb={60}
              sizePx={256}
              value={standaloneAvatar}
              onChange={(next) => {
                setStandaloneAvatar(next);
                if (next && typeof next === 'object' && 'sizeBytes' in next) {
                  pushToast({
                    tone: 'success',
                    title: 'Avatar Cropped & Compressed',
                    description: `${((next as { sizeBytes: number }).sizeBytes / 1024).toFixed(1)} KB (${avatarShape})`,
                  });
                }
              }}
            />

            <SwitchField
              variant="card-tile"
              intent="danger"
              label="Hold-to-Activate Maintenance Override (700ms Guard)"
              description="Requires press-and-hold confirmation before flipping."
              checked={maintenanceOverride}
              safetyGuard={{ mode: 'hold', direction: 'on', holdMs: 700 }}
              onChange={(next) => {
                const enabled = Boolean(next);
                setMaintenanceOverride(enabled);
                pushToast({ tone: enabled ? 'warning' : 'info', title: `Maintenance Override ${enabled ? 'enabled' : 'disabled'}` });
              }}
            />
          </div>
        </Card>
      </div>

      <ConflictMergeModal
        open={conflictOpen}
        localDraft={{
          vendorName: 'Apollo Diagnostics (Local Edit)',
          taxRate: 12,
          paymentTerms: 'NET-45',
        }}
        serverRecord={{
          vendorName: 'Apollo Diagnostics Ltd',
          taxRate: 18,
          paymentTerms: 'NET-30',
        }}
        fieldLabels={{
          vendorName: 'Counterparty Name',
          taxRate: 'Tax Rate (%)',
          paymentTerms: 'Payment Terms',
        }}
        onClose={() => setConflictOpen(false)}
        onResolve={(merged) => {
          setConflictOpen(false);
          pushToast({
            tone: 'success',
            title: 'Conflict Resolved',
            description: `Kept taxRate=${String(merged.taxRate)}% & terms=${String(merged.paymentTerms)}`,
          });
        }}
      />
    </div>
  );
};
