import React, { useMemo, useState } from 'react';
import { FileSearch, FileSpreadsheet, FileText, Folder, FolderOpen, Lock } from 'lucide-react';
import { DocumentViewerDrawer } from '../../../ui-engine/plugins/doc-viewer/DocumentViewerDrawer';
import { TreeListBlock } from '../../../ui-engine/react/tree-list/TreeListBlock';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { Button, EngineButton } from '../../../ui-engine/react/primitives/Button';
import { Alert } from '../../../ui-engine/react/primitives/FeedbackStates';
import {
  SHOWCASE_DRIVE_ROOTS,
  SHOWCASE_DRIVE_SCHEMA,
  SHOWCASE_PREVIEW_DOCS,
} from '../showcase.data';

export const ShowcaseDriveView: React.FC = () => {
  const [viewMode, setViewMode] = useState<'drive-table' | 'compact-tree'>('drive-table');
  const [viewerOpen, setViewerOpen] = useState(false);

  const schema = useMemo(
    () => ({
      ...SHOWCASE_DRIVE_SCHEMA,
      viewMode,
    }),
    [viewMode]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]">
        <div>
          <h2 className="text-sm font-bold text-[var(--uie-text-primary)]">
            Enterprise Document Vault &amp; Multi-Column Drive Tree
          </h2>
          <p className="text-xs text-[var(--uie-text-muted)]">
            Async lazy-loaded remote folders, Shift+Click range selection, inline rename, drag-and-drop drop-into guards, &amp; document SHA-256 preview.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center gap-1">
            {(['drive-table', 'compact-tree'] as const).map((vm) => (
              <EngineButton
                key={vm}
                onClick={() => setViewMode(vm)}
                className={`px-2.5 py-1 rounded font-semibold ${
                  viewMode === vm
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                    : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
                }`}
              >
                {vm}
              </EngineButton>
            ))}
          </div>
          <Button
            size="xs"
            intent="primary"
            variant="soft"
            leftIcon={<FileSearch className="w-3.5 h-3.5" />}
            onClick={() => setViewerOpen(true)}
          >
            Inspect Vault Docs
          </Button>
          <Badge tone="primary">Lazy Async Children</Badge>
        </div>
      </div>

      <Alert
        tone="info"
        title="Try interactive Drive operations"
        message="Expand '02 · Clinical NABH Archive' to trigger simulated remote lazy loading, filter across nested branches, or inspect '03 · Board Compensation Vault (Locked)'."
      />

      <TreeListBlock
        key={viewMode}
        schema={schema}
        data={SHOWCASE_DRIVE_ROOTS}
        defaultExpandedIds={['drv_fin']}
        maxHeightPx={460}
        iconRenderer={(iconKey) => {
          switch (iconKey) {
            case 'folder-open':
              return <FolderOpen className="w-4 h-4 text-[var(--uie-accent-primary)]" />;
            case 'folder':
              return <Folder className="w-4 h-4 text-[var(--uie-accent-primary)]" />;
            case 'lock':
              return <Lock className="w-4 h-4 text-amber-500" />;
            case 'pdf':
              return <FileText className="w-4 h-4 text-rose-500" />;
            case 'spreadsheet':
              return <FileSpreadsheet className="w-4 h-4 text-emerald-500" />;
            default:
              return <FileText className="w-4 h-4 text-[var(--uie-text-muted)]" />;
          }
        }}
      />

      <DocumentViewerDrawer
        open={viewerOpen}
        documents={SHOWCASE_PREVIEW_DOCS}
        watermarkText="CONFIDENTIAL VAULT • READ-ONLY"
        onClose={() => setViewerOpen(false)}
      />
    </div>
  );
};
