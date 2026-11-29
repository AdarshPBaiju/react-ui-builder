import React, { useMemo, useState } from 'react';
import { CheckCircle2, Edit3, Plus, Scan, ShieldAlert, Trash2 } from 'lucide-react';
import {
  CLINICAL_IMAGE_TEMPLATES,
  MARKER_SEVERITY_META,
  type ImageAnnotationMarker,
  type ImageMarkerShape,
  type ImageMarkerValue,
  type MarkerSeverity,
  type ObservationStatus,
} from '../../../ui-engine/core/engines/annotation-engine/image-markers';
import type { FieldNode } from '../../../ui-engine/core/schemas/form.schema';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { Button, IconButton } from '../../../ui-engine/react/primitives/Button';
import { EngineInput, EngineNumberInput, EngineTextarea } from '../../../ui-engine/react/primitives/EngineInput';
import { StyledSelect } from '../../../ui-engine/react/primitives/StyledSelect';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { SideDrawer } from '../../../ui-engine/react/overlays/SideDrawer';
import { ImageMarkerField } from '../../../ui-engine/react/fields/ImageMarkerField';
import { SignaturePadField } from '../../../ui-engine/react/fields/SignaturePadField';
import { TagInputField } from '../../../ui-engine/react/fields/StructuredEntryFields';
import type { PatientRecord } from '../types';

const IMAGE_STUDY_FIELD: FieldNode = {
  kind: 'field',
  name: 'imagingStudy',
  type: 'image-marker',
  label: 'Clinical Imaging Study & Spatial Markings',
  imageMarkerConfig: {
    allowImageUpload: true,
    allowEditMarkers: true,
    presetImages: CLINICAL_IMAGE_TEMPLATES.map((t) => ({
      id: t.id,
      label: t.label,
      imageUrl: t.imageUrl,
      category: t.modality,
    })),
  },
};

const SIGNATURE_FIELD: FieldNode = {
  kind: 'field',
  name: 'clinicianSignature',
  type: 'signature',
  label: 'Attending Clinician Digital Signature',
  signatureConfig: {
    modes: ['draw', 'type', 'upload'],
    requireAttestationName: true,
    showTimestamp: true,
    heightPx: 132,
  },
};

const TAGS_FIELD: FieldNode = {
  kind: 'field',
  name: 'observationTags',
  type: 'tags',
  label: 'Clinical Tags',
  tagsConfig: {
    maxTags: 8,
    suggestions: ['Priority Review', 'Pulmonary', 'Radiology Verified', 'Follow-Up 48h', 'Orthopedic'],
  },
};

const INITIAL_MARKERS: ImageAnnotationMarker[] = [
  {
    id: 'obs-1',
    x: 64,
    y: 52,
    shape: 'circle',
    widthPct: 14,
    heightPct: 14,
    label: 'Left Basilar Haze',
    anatomicalSite: 'Left Lower Lobe',
    severity: 'warning',
    status: 'active',
    notes: 'Mild patchy opacity noted along costophrenic angle; correlate with SpO2 and CBC.',
    author: 'Dr. Elena Rostova',
    updatedAt: '2026-11-28T10:15:00.000Z',
  },
  {
    id: 'obs-2',
    x: 34,
    y: 44,
    shape: 'pin',
    label: 'Right Hilum Prominence',
    anatomicalSite: 'Right Perihilar Region',
    severity: 'info',
    status: 'monitoring',
    notes: 'Stable perihilar vascular markings compared to prior study.',
    author: 'Dr. Aria Chen',
    updatedAt: '2026-11-28T09:40:00.000Z',
  },
];

interface DraftObservation {
  id: string | null;
  label: string;
  anatomicalSite: string;
  severity: MarkerSeverity;
  status: ObservationStatus;
  shape: ImageMarkerShape;
  x: number;
  y: number;
  notes: string;
}

const EMPTY_DRAFT: DraftObservation = {
  id: null,
  label: '',
  anatomicalSite: '',
  severity: 'warning',
  status: 'active',
  shape: 'pin',
  x: 50,
  y: 50,
  notes: '',
};

const STATUS_BADGE: Record<ObservationStatus, { label: string; tone: 'danger' | 'warning' | 'success' }> = {
  active: { label: 'Active', tone: 'danger' },
  monitoring: { label: 'Monitoring', tone: 'warning' },
  resolved: { label: 'Resolved', tone: 'success' },
};

/**
 * Healthcare Clinical Image Observations Page:
 * clinicians attach medical scans or anatomical plates, click directly on the image
 * to add spatial markings with clinical notes, inspect/filter findings, edit existing
 * observations in a smooth slide-over SideDrawer, and sign off digitally.
 */
export const ClinicalImageObservationsView: React.FC<{
  patients: PatientRecord[];
  onNotify?: (message: string) => void;
}> = ({ patients, onNotify }) => {
  const [selectedPatientId, setSelectedPatientId] = useState(patients[0]?.id ?? 'p1');
  const [studyValue, setStudyValue] = useState<ImageMarkerValue>(() => ({
    imageUrl: CLINICAL_IMAGE_TEMPLATES[0].imageUrl,
    imageLabel: CLINICAL_IMAGE_TEMPLATES[0].label,
    markers: INITIAL_MARKERS,
  }));

  const [severityFilter, setSeverityFilter] = useState<'all' | MarkerSeverity>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState<DraftObservation>(EMPTY_DRAFT);
  const [clinicalTags, setClinicalTags] = useState<string[]>(['Radiology Verified', 'Follow-Up 48h']);
  const [signatureVal, setSignatureVal] = useState<unknown>(null);

  const activePatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) ?? patients[0],
    [patients, selectedPatientId]
  );

  const visibleMarkers = useMemo(
    () =>
      severityFilter === 'all'
        ? studyValue.markers
        : studyValue.markers.filter((m) => m.severity === severityFilter),
    [studyValue.markers, severityFilter]
  );

  const openAddDrawer = () => {
    setDraft({
      ...EMPTY_DRAFT,
      label: `Finding #${studyValue.markers.length + 1}`,
    });
    setDrawerOpen(true);
  };

  const openEditDrawer = (marker: ImageAnnotationMarker) => {
    setDraft({
      id: marker.id,
      label: marker.label,
      anatomicalSite: marker.anatomicalSite ?? '',
      severity: marker.severity,
      status: marker.status,
      shape: marker.shape,
      x: marker.x,
      y: marker.y,
      notes: marker.notes ?? '',
    });
    setDrawerOpen(true);
  };

  const saveDraftObservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.label.trim()) return;

    const now = new Date().toISOString();
    if (draft.id) {
      setStudyValue((prev) => ({
        ...prev,
        markers: prev.markers.map((m) =>
          m.id === draft.id
            ? {
                ...m,
                label: draft.label.trim(),
                anatomicalSite: draft.anatomicalSite.trim(),
                severity: draft.severity,
                status: draft.status,
                shape: draft.shape,
                x: draft.x,
                y: draft.y,
                notes: draft.notes.trim(),
                updatedAt: now,
              }
            : m
        ),
      }));
      onNotify?.(`Updated observation "${draft.label.trim()}"`);
    } else {
      const nextMarker: ImageAnnotationMarker = {
        id: `obs-${Date.now()}`,
        label: draft.label.trim(),
        anatomicalSite: draft.anatomicalSite.trim(),
        severity: draft.severity,
        status: draft.status,
        shape: draft.shape,
        widthPct: draft.shape === 'circle' || draft.shape === 'box' ? 14 : undefined,
        heightPct: draft.shape === 'circle' || draft.shape === 'box' ? 14 : undefined,
        x: draft.x,
        y: draft.y,
        notes: draft.notes.trim(),
        author: activePatient?.doc ?? 'Attending Physician',
        updatedAt: now,
      };
      setStudyValue((prev) => ({ ...prev, markers: [...prev.markers, nextMarker] }));
      onNotify?.(`Added spatial observation "${nextMarker.label}"`);
    }
    setDrawerOpen(false);
  };

  const deleteObservation = (markerId: string) => {
    setStudyValue((prev) => ({
      ...prev,
      markers: prev.markers.filter((m) => m.id !== markerId),
    }));
    onNotify?.('Removed spatial observation marker.');
  };

  return (
    <div className="space-y-4">
      {/* Study Selection & Patient Context Bar */}
      <Card
        title={
          <span className="inline-flex items-center gap-2">
            <Scan className="w-4 h-4 text-[var(--uie-accent-primary)]" />
            <span>Clinical Image Annotations &amp; Observations</span>
          </span>
        }
        subtitle="Click anywhere on a diagnostic scan or body chart to drop markers, then review or edit clinical findings."
        headerActions={
          <div className="flex flex-wrap items-center gap-2">
            {patients.length > 0 && (
              <StyledSelect
                ariaLabel="Select patient record"
                size="sm"
                value={selectedPatientId}
                onChange={setSelectedPatientId}
                className="w-56"
                options={patients.slice(0, 15).map((p) => ({
                  value: p.id,
                  label: `${p.name} (${p.mrn})`,
                  description: p.dx,
                }))}
              />
            )}
            <Button size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={openAddDrawer}>
              Add Observation
            </Button>
          </div>
        }
      >
        {activePatient && (
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            <Badge tone="primary">{activePatient.name}</Badge>
            <Badge tone="neutral">{activePatient.mrn}</Badge>
            <Badge tone="neutral">{activePatient.bed}</Badge>
            <Badge tone="info">{activePatient.dx}</Badge>
          </div>
        )}

        <ImageMarkerField
          field={IMAGE_STUDY_FIELD}
          path="imagingStudy"
          inputId="hc-image-study-marker"
          value={studyValue}
          disabled={false}
          readOnly={false}
          hasError={false}
          onChange={(next) => setStudyValue(next as ImageMarkerValue)}
          onBlur={() => {}}
        />
      </Card>

      {/* Structured Observations Ledger & Sign-off */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <Card
          className="xl:col-span-7"
          title={`Recorded Clinical Observations (${visibleMarkers.length})`}
          headerActions={
            <div className="flex flex-wrap items-center gap-1">
              {(['all', 'critical', 'warning', 'info', 'resolved'] as const).map((sev) => (
                <Button
                  key={sev}
                  size="xs"
                  variant={severityFilter === sev ? 'solid' : 'outline'}
                  intent={severityFilter === sev ? 'primary' : 'neutral'}
                  onClick={() => setSeverityFilter(sev)}
                >
                  {sev === 'all' ? 'All' : MARKER_SEVERITY_META[sev].label}
                </Button>
              ))}
            </div>
          }
        >
          {visibleMarkers.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--uie-text-muted)] border border-dashed border-[var(--uie-border-subtle)] rounded-[var(--uie-radius-sm)]">
              No observations match this filter. Click the scan above or press "Add Observation".
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleMarkers.map((obs, idx) => {
                const sevMeta = MARKER_SEVERITY_META[obs.severity];
                const statusMeta = STATUS_BADGE[obs.status];
                return (
                  <div
                    key={obs.id}
                    className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          style={{ backgroundColor: sevMeta.hex }}
                          className="w-5 h-5 rounded-full text-white text-[10px] font-mono font-bold inline-flex items-center justify-center shrink-0"
                        >
                          {idx + 1}
                        </span>
                        <span className="text-sm font-semibold text-[var(--uie-text-primary)]">{obs.label}</span>
                        <Badge tone={sevMeta.badgeTone}>{sevMeta.label}</Badge>
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </div>
                      <div className="text-[11px] text-[var(--uie-text-muted)] font-mono">
                        {obs.anatomicalSite ? `${obs.anatomicalSite} · ` : ''}
                        Coords ({obs.x.toFixed(1)}%, {obs.y.toFixed(1)}%) · {obs.shape}
                      </div>
                      {obs.notes && (
                        <p className="text-xs text-[var(--uie-text-secondary)] leading-relaxed">{obs.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="xs"
                        variant="outline"
                        intent="neutral"
                        leftIcon={<Edit3 className="w-3 h-3" />}
                        onClick={() => openEditDrawer(obs)}
                      >
                        Edit Observation
                      </Button>
                      <IconButton
                        ariaLabel={`Remove observation ${obs.label}`}
                        size="xs"
                        variant="ghost"
                        intent="danger"
                        icon={<Trash2 className="w-3.5 h-3.5" />}
                        onClick={() => deleteObservation(obs.id)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Clinician Report Attestation & Digital Signature */}
        <Card
          className="xl:col-span-5"
          title="Clinician Attestation & Sign-Off"
          subtitle="Tag clinical findings and affix an electronic signature to finalize this imaging report."
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--uie-text-secondary)] block">
                Diagnostic &amp; Impression Tags
              </label>
              <TagInputField
                field={TAGS_FIELD}
                path="observationTags"
                inputId="hc-obs-tags"
                variantClass="uie-input-base uie-input-sm uie-input-outlined"
                value={clinicalTags}
                disabled={false}
                readOnly={false}
                hasError={false}
                onChange={(v) => setClinicalTags(v as string[])}
                onBlur={() => {}}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--uie-text-secondary)] block">
                Clinician Digital Signature
              </label>
              <SignaturePadField
                field={SIGNATURE_FIELD}
                path="clinicianSignature"
                inputId="hc-obs-signature"
                value={signatureVal}
                disabled={false}
                readOnly={false}
                hasError={false}
                onChange={setSignatureVal}
                onBlur={() => {}}
              />
            </div>

            <Button
              size="sm"
              className="w-full"
              leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!signatureVal) {
                  onNotify?.('Please draw, type, or upload a clinician signature before finalizing.');
                  return;
                }
                onNotify?.(
                  `Finalized ${studyValue.markers.length} imaging observation(s) for ${activePatient?.name ?? 'patient'}.`
                );
              }}
            >
              Finalize &amp; Sign Clinical Report
            </Button>
          </div>
        </Card>
      </div>

      {/* Add / Edit Observation Slide-Over Drawer */}
      <SideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        side="right"
        size="sm"
        title={draft.id ? 'Edit Clinical Observation' : 'Add Clinical Observation'}
        subtitle={activePatient ? `${activePatient.name} · ${activePatient.mrn}` : undefined}
        footer={
          <>
            <Button size="sm" variant="ghost" intent="neutral" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={saveDraftObservation}>
              Save Observation
            </Button>
          </>
        }
      >
        <form className="space-y-3.5" onSubmit={saveDraftObservation}>
          <div className="space-y-1">
            <label htmlFor="obs-title-input" className="text-xs font-semibold text-[var(--uie-text-secondary)] block">
              Finding Title
            </label>
            <EngineInput
              id="obs-title-input"
              size="sm"
              type="text"
              value={draft.label}
              onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))}
              placeholder="e.g. Right Lower Quadrant Tenderness"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="obs-site-input" className="text-xs font-semibold text-[var(--uie-text-secondary)] block">
              Anatomical Site / Region
            </label>
            <EngineInput
              id="obs-site-input"
              size="sm"
              type="text"
              value={draft.anatomicalSite}
              onChange={(e) => setDraft((d) => ({ ...d, anatomicalSite: e.target.value }))}
              placeholder="e.g. Left Lower Lobe / RLQ"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--uie-text-secondary)] block">Severity</label>
              <StyledSelect
                ariaLabel="Draft severity"
                size="sm"
                value={draft.severity}
                onChange={(val) => setDraft((d) => ({ ...d, severity: val as MarkerSeverity }))}
                options={Object.entries(MARKER_SEVERITY_META).map(([k, meta]) => ({
                  value: k,
                  label: meta.label,
                }))}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--uie-text-secondary)] block">Status</label>
              <StyledSelect
                ariaLabel="Draft status"
                size="sm"
                value={draft.status}
                onChange={(val) => setDraft((d) => ({ ...d, status: val as ObservationStatus }))}
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'monitoring', label: 'Monitoring' },
                  { value: 'resolved', label: 'Resolved' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--uie-text-secondary)] block">Shape</label>
              <StyledSelect
                ariaLabel="Marker shape"
                size="sm"
                value={draft.shape}
                onChange={(val) => setDraft((d) => ({ ...d, shape: val as ImageMarkerShape }))}
                options={[
                  { value: 'pin', label: 'Pin' },
                  { value: 'circle', label: 'Circle' },
                  { value: 'box', label: 'Box' },
                  { value: 'arrow', label: 'Pointer' },
                  { value: 'freehand', label: 'Custom Draw' },
                ]}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--uie-text-secondary)] block">X (%)</label>
              <EngineNumberInput
                size="sm"
                min={2}
                max={98}
                value={draft.x}
                onValueChange={(v) => setDraft((d) => ({ ...d, x: Number(v) || 50 }))}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--uie-text-secondary)] block">Y (%)</label>
              <EngineNumberInput
                size="sm"
                min={2}
                max={98}
                value={draft.y}
                onValueChange={(v) => setDraft((d) => ({ ...d, y: Number(v) || 50 }))}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="obs-notes-input" className="text-xs font-semibold text-[var(--uie-text-secondary)] block">
              Clinical Notes
            </label>
            <EngineTextarea
              id="obs-notes-input"
              size="sm"
              rows={4}
              value={draft.notes}
              onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
              placeholder="Document lesion characteristics, differential impressions, and follow-up plan…"
            />
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-[var(--uie-text-muted)]">
            <ShieldAlert className="w-3.5 h-3.5 text-[var(--uie-accent-primary)] shrink-0" />
            <span>Changes sync immediately onto the diagnostic plate pins and record log.</span>
          </div>
        </form>
      </SideDrawer>
    </div>
  );
};
