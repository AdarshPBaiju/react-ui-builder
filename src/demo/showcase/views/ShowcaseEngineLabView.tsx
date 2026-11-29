import React, { useMemo, useState } from 'react';
import { Code2, FileCheck2, Palette, ShieldAlert } from 'lucide-react';
import {
  generate12StepScale,
  type ResolvedThemeMode,
} from '../../../ui-engine/core/engines/color-engine/scale-generator';
import { evaluateContrast } from '../../../ui-engine/core/engines/color-engine/contrast';
import { drfCodec } from '../../../ui-engine/adapters/backend/drf-codec';
import { graphqlCodec } from '../../../ui-engine/adapters/backend/graphql-codec';
import { rfc7807Codec } from '../../../ui-engine/adapters/backend/rfc7807-codec';
import {
  inspectMagicBytes,
  SUPPORTED_FILE_FORMATS,
} from '../../../ui-engine/core/engines/file-engine/magic-bytes';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { EngineButton } from '../../../ui-engine/react/primitives/Button';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';

const PRESET_SEEDS = ['#4f46e5', '#06b6d4', '#059669', '#d97706', '#e11d48', '#7c3aed'];

const CODEC_SAMPLES = {
  drf: {
    codec: drfCodec,
    label: 'Django REST Framework (Nested Array Errors)',
    status: 400,
    payload: {
      customer_id: ['Master account inactive in billing region.'],
      lines: [{ rate: ['Exceeds contracted tariff ceiling.'] }],
      non_field_errors: ['Journal batch is out of balance by $420.00.'],
    },
  },
  rfc7807: {
    codec: rfc7807Codec,
    label: 'FastAPI / RFC 7807 Problem+JSON',
    status: 422,
    payload: {
      title: 'Unprocessable ERP Entity',
      detail: [
        { loc: ['body', 'gstin'], msg: 'Checksum digit mismatch' },
        { loc: ['body', 'lines', 1, 'qty'], msg: 'Must be >= 1' },
      ],
    },
  },
  graphql: {
    codec: graphqlCodec,
    label: 'GraphQL Extensions Validation Payload',
    status: 200,
    payload: {
      errors: [
        {
          message: 'Mutation ApprovalGateFailed',
          extensions: {
            code: 'APPROVAL_THRESHOLD_EXCEEDED',
            fieldErrors: { taxRate: ['Override requires CFO scope.'] },
          },
        },
      ],
    },
  },
} as const;

const MAGIC_SAMPLES = [
  { id: 'pdf', label: 'Valid PDF Header (%PDF-1.7)', filename: 'audit.pdf', bytes: [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31] },
  { id: 'png', label: 'Valid PNG Header (89 50 4E 47)', filename: 'scan.png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { id: 'xlsx', label: 'Valid OpenXML / ZIP Header (50 4B 03 04)', filename: 'ledger.xlsx', bytes: [0x50, 0x4b, 0x03, 0x04] },
  { id: 'exe', label: 'Spoofed Windows .EXE masquerading as invoice.pdf (4D 5A)', filename: 'invoice.pdf', bytes: [0x4d, 0x5a, 0x90, 0x00] },
] as const;

export const ShowcaseEngineLabView: React.FC = () => {
  const [seedHex, setSeedHex] = useState('#4f46e5');
  const [scaleMode, setScaleMode] = useState<ResolvedThemeMode>('light');
  const [codecKey, setCodecKey] = useState<keyof typeof CODEC_SAMPLES>('drf');
  const [magicIdx, setMagicIdx] = useState(0);

  const scale = useMemo(() => generate12StepScale(seedHex, scaleMode), [seedHex, scaleMode]);
  const contrastLight = useMemo(() => evaluateContrast('#ffffff', seedHex), [seedHex]);
  const contrastDark = useMemo(() => evaluateContrast('#0f172a', seedHex), [seedHex]);

  const activeCodecSample = CODEC_SAMPLES[codecKey];
  const decodedError = useMemo(
    () => activeCodecSample.codec.decodeError?.(activeCodecSample.status, activeCodecSample.payload) ?? null,
    [activeCodecSample]
  );

  const activeMagic = MAGIC_SAMPLES[magicIdx];
  const inspectedMagic = useMemo(
    () => inspectMagicBytes(new Uint8Array(activeMagic.bytes)),
    [activeMagic]
  );

  return (
    <div className="space-y-5">
      {/* 1. OKLCH 12-Step Token Scale & APCA Perceptual Contrast Lab */}
      <Card>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[var(--uie-text-primary)] flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-[var(--uie-accent-primary)]" />
                OKLCH 12-Step Perceptual Scale Generator &amp; APCA Lc Contrast Solver
              </h3>
              <p className="text-xs text-[var(--uie-text-muted)]">
                Generates uniform luminance scales across Light, Obsidian Dark, OLED Pure Black, Dim, and High-Contrast modes from any seed color.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {PRESET_SEEDS.map((hex) => (
                <EngineButton
                  key={hex}
                  aria-label={`Select seed ${hex}`}
                  onClick={() => setSeedHex(hex)}
                  className={`w-6 h-6 rounded-full border-2 ${
                    seedHex === hex ? 'border-[var(--uie-text-primary)] scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-semibold text-[var(--uie-text-muted)] mr-1">Target Mode:</span>
            {(['light', 'dark', 'dark-oled', 'dim', 'high-contrast-light', 'high-contrast-dark'] as ResolvedThemeMode[]).map((m) => (
              <EngineButton
                key={m}
                onClick={() => setScaleMode(m)}
                className={`px-2 py-0.5 rounded font-mono ${
                  scaleMode === m
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                    : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
                }`}
              >
                {m}
              </EngineButton>
            ))}
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-1.5">
            {scale.map((color, idx) => (
              <div
                key={idx}
                className="rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] overflow-hidden"
              >
                <div className="h-10 w-full" style={{ backgroundColor: color }} />
                <div className="p-1 text-[10px] font-mono text-center bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)]">
                  <div>Step {idx + 1}</div>
                  <div className="truncate">{color}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-2.5 rounded border border-[var(--uie-border-subtle)] flex items-center justify-between">
              <span>White Text (#FFF) on {seedHex}:</span>
              <div className="flex items-center gap-2 font-mono">
                <Badge tone={contrastLight?.passesAA ? 'success' : 'warning'}>
                  WCAG {contrastLight?.wcagRatio}:1 ({contrastLight?.grade})
                </Badge>
                <Badge tone={contrastLight?.passesApcaBody ? 'primary' : 'neutral'}>
                  APCA Lc {contrastLight?.apcaLc}
                </Badge>
              </div>
            </div>
            <div className="p-2.5 rounded border border-[var(--uie-border-subtle)] flex items-center justify-between">
              <span>Dark Ink (#0F172A) on {seedHex}:</span>
              <div className="flex items-center gap-2 font-mono">
                <Badge tone={contrastDark?.passesAA ? 'success' : 'warning'}>
                  WCAG {contrastDark?.wcagRatio}:1 ({contrastDark?.grade})
                </Badge>
                <Badge tone={contrastDark?.passesApcaBody ? 'primary' : 'neutral'}>
                  APCA Lc {contrastDark?.apcaLc}
                </Badge>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* 2. Backend Protocol Codec Normalizer + Binary Magic-Byte Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--uie-text-primary)] flex items-center gap-1.5">
                <Code2 className="w-4 h-4 text-[var(--uie-accent-primary)]" />
                Backend Wire Codec Error Normalizer
              </h3>
              <Badge tone="primary">{activeCodecSample.codec.name}</Badge>
            </div>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {(Object.keys(CODEC_SAMPLES) as Array<keyof typeof CODEC_SAMPLES>).map((k) => (
                <EngineButton
                  key={k}
                  onClick={() => setCodecKey(k)}
                  className={`px-2.5 py-1 rounded font-semibold ${
                    codecKey === k
                      ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                      : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
                  }`}
                >
                  {k.toUpperCase()}
                </EngineButton>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-2 text-[11px] font-mono">
              <div className="p-2.5 rounded bg-[var(--uie-bg-subtle)]/50 border border-[var(--uie-border-subtle)] overflow-x-auto">
                <div className="text-[var(--uie-text-muted)] mb-1">// Raw Response ({activeCodecSample.status}):</div>
                <pre>{JSON.stringify(activeCodecSample.payload, null, 2)}</pre>
              </div>
              <div className="p-2.5 rounded bg-[var(--uie-accent-soft)]/30 border border-[var(--uie-accent-primary)]/30 overflow-x-auto">
                <div className="text-[var(--uie-accent-primary)] font-bold mb-1">// Normalized ApiError (Ready for server-hydrator):</div>
                <pre>{JSON.stringify(decodedError, null, 2)}</pre>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--uie-text-primary)] flex items-center gap-1.5">
                {inspectedMagic.isExecutable ? (
                  <ShieldAlert className="w-4 h-4 text-[var(--uie-danger)]" />
                ) : (
                  <FileCheck2 className="w-4 h-4 text-[var(--uie-accent-primary)]" />
                )}
                Binary Magic-Byte Security Inspector
              </h3>
              <Badge tone={inspectedMagic.isExecutable ? 'danger' : 'success'}>
                {inspectedMagic.isExecutable ? 'BLOCKED EXECUTABLE' : inspectedMagic.detectedMime ?? 'Unknown'}
              </Badge>
            </div>

            <div className="flex flex-wrap gap-1.5 text-xs">
              {MAGIC_SAMPLES.map((s, idx) => (
                <EngineButton
                  key={s.id}
                  onClick={() => setMagicIdx(idx)}
                  className={`px-2.5 py-1 rounded font-medium ${
                    magicIdx === idx
                      ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                      : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
                  }`}
                >
                  {s.id.toUpperCase()} ({s.filename})
                </EngineButton>
              ))}
            </div>

            <div className="p-3 rounded bg-[var(--uie-bg-subtle)]/50 border border-[var(--uie-border-subtle)] text-xs font-mono space-y-1">
              <div>Filename: {activeMagic.filename}</div>
              <div>
                Header Hex: {activeMagic.bytes.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ')}
              </div>
              <div>Detected MIME: {inspectedMagic.detectedMime ?? 'null'}</div>
              <div>Executable Spoof Guard: {String(inspectedMagic.isExecutable)}</div>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-semibold text-[var(--uie-text-muted)]">
                Supported Formats Matrix ({SUPPORTED_FILE_FORMATS.length} Enterprise Types):
              </div>
              <div className="flex flex-wrap gap-1">
                {SUPPORTED_FILE_FORMATS.map((f) => (
                  <Badge key={f.id} tone="neutral">
                    {f.label}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};
