import React, { useState } from 'react';
import {
  Download,
  ListTree,
  Maximize2,
  Redo2,
  Search,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CanvasMode, TreeOrientation } from '../../core/schemas/canvas.schema';
import { Button, IconButton } from '../../react/primitives/Button';
import { EngineInput } from '../../react/primitives/EngineInput';
import { StyledSelect } from '../../react/primitives/StyledSelect';

export interface CanvasToolbarProps {
  mode: CanvasMode;
  zoom: number;
  orientation: TreeOrientation;
  outlinerMode: boolean;
  canUndo: boolean;
  canRedo: boolean;
  allowOutlinerFlip?: boolean;
  enableSearchJump?: boolean;
  allowExports?: Array<'png' | 'svg' | 'json'>;
  onZoomChange: (nextZoom: number) => void;
  onFitView: () => void;
  onChangeOrientation: (next: TreeOrientation) => void;
  onToggleOutliner: () => void;
  onSearch: (query: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onExportJson?: () => void;
}

export const CanvasToolbar: React.FC<CanvasToolbarProps> = ({
  mode,
  zoom,
  orientation,
  outlinerMode,
  canUndo,
  canRedo,
  allowOutlinerFlip = true,
  enableSearchJump = true,
  allowExports = ['json'],
  onZoomChange,
  onFitView,
  onChangeOrientation,
  onToggleOutliner,
  onSearch,
  onUndo,
  onRedo,
  onExportJson,
}) => {
  const [searchDraft, setSearchDraft] = useState('');

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[var(--uie-bg-surface)] border-b border-[var(--uie-border-default)] text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        {enableSearchJump && (
          <EngineInput
            size="xs"
            type="text"
            aria-label="Search canvas nodes"
            placeholder="Find node + Enter..."
            leadingIcon={<Search className="w-3 h-3" />}
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchDraft.trim()) {
                e.preventDefault();
                onSearch(searchDraft.trim());
              }
            }}
            className="w-44"
          />
        )}

        {(mode === 'tree' || mode === 'hybrid') && (
          <div className="w-32">
            <StyledSelect
              size="xs"
              ariaLabel="Tree orientation"
              value={orientation}
              options={[
                { value: 'top-down', label: 'Top-Down' },
                { value: 'left-right', label: 'Left-Right' },
                { value: 'bottom-up', label: 'Bottom-Up' },
                { value: 'radial', label: 'Radial' },
              ]}
              onChange={(val) => onChangeOrientation(val as TreeOrientation)}
            />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <IconButton
          ariaLabel="Undo canvas action"
          size="xs"
          variant="ghost"
          intent="neutral"
          disabled={!canUndo}
          icon={<Undo2 className="w-3.5 h-3.5" />}
          onClick={onUndo}
        />
        <IconButton
          ariaLabel="Redo canvas action"
          size="xs"
          variant="ghost"
          intent="neutral"
          disabled={!canRedo}
          icon={<Redo2 className="w-3.5 h-3.5" />}
          onClick={onRedo}
        />

        <span className="mx-1 h-4 w-px bg-[var(--uie-border-subtle)]" />

        <IconButton
          ariaLabel="Zoom out"
          size="xs"
          variant="ghost"
          intent="neutral"
          icon={<ZoomOut className="w-3.5 h-3.5" />}
          onClick={() => onZoomChange(Number((zoom - 0.15).toFixed(2)))}
        />
        <span className="font-mono text-[11px] font-semibold min-w-[3rem] text-center text-[var(--uie-text-secondary)]">
          {Math.round(zoom * 100)}%
        </span>
        <IconButton
          ariaLabel="Zoom in"
          size="xs"
          variant="ghost"
          intent="neutral"
          icon={<ZoomIn className="w-3.5 h-3.5" />}
          onClick={() => onZoomChange(Number((zoom + 0.15).toFixed(2)))}
        />
        <IconButton
          ariaLabel="Fit view"
          size="xs"
          variant="ghost"
          intent="neutral"
          icon={<Maximize2 className="w-3.5 h-3.5" />}
          onClick={onFitView}
        />

        {allowOutlinerFlip && (
          <Button
            size="xs"
            variant={outlinerMode ? 'solid' : 'outline'}
            intent="primary"
            leftIcon={<ListTree className="w-3.5 h-3.5" />}
            onClick={onToggleOutliner}
          >
            {outlinerMode ? 'Canvas View' : 'Outliner'}
          </Button>
        )}

        {allowExports.includes('json') && onExportJson && (
          <IconButton
            ariaLabel="Export canvas JSON"
            size="xs"
            variant="ghost"
            intent="neutral"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={onExportJson}
          />
        )}
      </div>
    </div>
  );
};
