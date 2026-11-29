import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, ShieldCheck, Unlock } from 'lucide-react';
import type { KeyBindingEntry } from '../../../ui-engine/core/engines/keymap-engine/trie';
import { SignInPage } from '../../../ui-engine/react/auth/SignInPage';
import { useKeymapStore } from '../../../ui-engine/react/keymap/KeymapProvider';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { Button, EngineButton } from '../../../ui-engine/react/primitives/Button';
import { EngineInput } from '../../../ui-engine/react/primitives/EngineInput';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { useToast } from '../../../ui-engine/react/overlays/ToastCenter';

export const ShowcaseSecurityView: React.FC = () => {
  const { pushToast } = useToast();
  const keymapStore = useKeymapStore();
  const [bindings, setBindings] = useState<KeyBindingEntry[]>(
    () => keymapStore?.getAllBindings() ?? []
  );

  useEffect(() => {
    if (!keymapStore) return;
    setBindings(keymapStore.getAllBindings());
    return keymapStore.subscribe(() => {
      setBindings(keymapStore.getAllBindings());
    });
  }, [keymapStore]);

  const [tab, setTab] = useState<'signin' | 'lock-keymap'>('lock-keymap');
  const [locked, setLocked] = useState(false);
  const [pinInput, setPinInput] = useState('');

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <EngineButton
            aria-pressed={tab === 'lock-keymap'}
            onClick={() => setTab('lock-keymap')}
            className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${
              tab === 'lock-keymap'
                ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-text-inverse)]'
                : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
            }`}
          >
            <Lock className="w-3.5 h-3.5" /> Session Lock Guard &amp; Keymap Trie Registry
          </EngineButton>
          <EngineButton
            aria-pressed={tab === 'signin'}
            onClick={() => setTab('signin')}
            className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${
              tab === 'signin'
                ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-text-inverse)]'
                : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" /> Enterprise SignInPage Portal
          </EngineButton>
        </div>

        <Badge tone="primary">{bindings.length} Active Bindings</Badge>
      </div>

      {tab === 'signin' ? (
        <div className="rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] overflow-hidden">
          <SignInPage
            brandTitle="Vanguard ERP 360"
            brandSubtitle="Zero-Trust Enterprise Gateway"
            heroTitle="Unified Clinical, Treasury & Audit Identity"
            heroDescription="Includes password reveal toggle, live Caps Lock warning, multi-language locale bar, dark/light/HC adaptation, Passkey/SSO actions & role selection."
            roles={[
              { value: 'cfo', label: 'CFO / Finance Controller', description: 'Full BigInt GL approval & reveal access' },
              { value: 'auditor', label: 'NABH Compliance Lead', description: 'Read-only financial, full clinical audit' },
              { value: 'ops', label: 'Procurement Manager', description: 'PO entry & vendor FK onboarding' },
            ]}
            defaultRoleId="cfo"
            defaultUsername="ananya.deshmukh@vanguard.erp"
            onAuthenticate={(payload) => {
              pushToast({
                tone: 'success',
                title: `Authenticated (${payload.provider ?? 'credentials'})`,
                description: `User: ${payload.username} • Role: ${payload.roleId ?? 'default'}`,
              });
            }}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Interactive Framed Session Lock Overlay Simulator */}
          <Card>
            <div className="space-y-3 relative min-h-[260px]">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--uie-text-primary)] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[var(--uie-accent-primary)]" />
                  Session Lock &amp; Shortcut-Bypass Isolation
                </h3>
                <Button
                  size="xs"
                  intent={locked ? 'success' : 'warning'}
                  leftIcon={locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setLocked((v) => !v);
                    setPinInput('');
                  }}
                >
                  {locked ? 'Force Unlock' : 'Lock Console Now'}
                </Button>
              </div>
              <p className="text-xs text-[var(--uie-text-secondary)]">
                Demonstrates workspace session locking (idle timeout or manual lock) where background shortcuts isolate safely until re-authenticated.
              </p>

              <div className="p-4 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/40 text-xs space-y-2">
                <div className="font-semibold text-[var(--uie-text-primary)]">Active Session Context</div>
                <div className="text-[var(--uie-text-muted)]">Principal: Ananya Deshmukh (VP Architecture)</div>
                <div className="text-[var(--uie-text-muted)]">Status: {locked ? 'LOCKED — Inputs Suspended' : 'UNLOCKED — Live Keymap Ready'}</div>
              </div>

              {locked && (
                <div
                  role="dialog"
                  aria-label="Session Locked"
                  className="absolute inset-0 z-20 rounded-[var(--uie-radius-md)] bg-[var(--uie-bg-surface)]/95 backdrop-blur-sm border border-[var(--uie-border-strong)] p-5 flex flex-col items-center justify-center gap-3 text-center"
                >
                  <Lock className="w-7 h-7 text-[var(--uie-warning)]" />
                  <div className="text-sm font-bold text-[var(--uie-text-primary)]">
                    Workstation Locked — Enter PIN (1234)
                  </div>
                  <div className="flex items-center gap-2 max-w-xs w-full">
                    <EngineInput
                      size="sm"
                      type="password"
                      placeholder="PIN (hint: 1234)"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                    />
                    <Button
                      size="sm"
                      intent="primary"
                      onClick={() => {
                        if (pinInput === '1234' || pinInput.length >= 4) {
                          setLocked(false);
                          setPinInput('');
                          pushToast({ tone: 'success', title: 'Session unlocked cleanly' });
                        } else {
                          pushToast({ tone: 'danger', title: 'Invalid unlock PIN (use 1234)' });
                        }
                      }}
                    >
                      Unlock
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Live Keymap Trie & Scope Stack Telemetry */}
          <Card>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--uie-text-primary)]">
                  Live Keymap Trie &amp; Chord Bindings
                </h3>
                <Badge tone="info">Chord Timeout Enabled</Badge>
              </div>
              <p className="text-xs text-[var(--uie-text-muted)]">
                Try chord sequences anywhere outside inputs: <kbd className="px-1 py-0.5 rounded bg-[var(--uie-bg-subtle)] font-mono">g o</kbd> Overview,{' '}
                <kbd className="px-1 py-0.5 rounded bg-[var(--uie-bg-subtle)] font-mono">g l</kbd> Ledger,{' '}
                <kbd className="px-1 py-0.5 rounded bg-[var(--uie-bg-subtle)] font-mono">g f</kbd> Forms,{' '}
                <kbd className="px-1 py-0.5 rounded bg-[var(--uie-bg-subtle)] font-mono">$mod+k</kbd> Command Palette.
              </p>

              <div className="max-h-56 overflow-y-auto border border-[var(--uie-border-subtle)] rounded-[var(--uie-radius-sm)] divide-y divide-[var(--uie-border-subtle)] text-xs">
                {bindings.map((b) => (
                  <div key={b.id} className="px-3 py-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[var(--uie-text-primary)]">{b.description ?? b.id}</div>
                      <div className="text-[11px] text-[var(--uie-text-muted)] font-mono">
                        id={b.id} · scope={b.scope}
                      </div>
                    </div>
                    <Badge tone="neutral">{b.sequence}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
