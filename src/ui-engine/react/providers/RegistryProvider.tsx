import React, { createContext, useContext, useMemo } from 'react';
import type { FieldNode, FieldType } from '../../core/schemas/form.schema';
import type { FileQueueItem } from '../../core/engines/file-engine/upload-queue';

export interface FieldComponentProps {
  field: FieldNode;
  path: string;
  value: unknown;
  onChange: (val: unknown, options?: { discrete?: boolean }) => void;
  onBlur: () => void;
  disabled: boolean;
  readOnly: boolean;
  hasError: boolean;
  describedById?: string;
}

export type FieldRendererComponent = React.ComponentType<FieldComponentProps>;
export type BlockRendererComponent = React.ComponentType<any>;
/** Keys may be exact MIME types, MIME wildcards, or lower-case file extensions. */
export interface FilePreviewRendererProps {
  item: FileQueueItem;
  onClose: () => void;
}
export type FilePreviewRendererComponent = React.ComponentType<FilePreviewRendererProps>;

export interface DocumentViewerRendererProps {
  document: {
    id: string;
    name: string;
    mime: string;
    sizeBytes: number;
    url?: string;
    textContent?: string;
    sha256?: string;
    scanStatus?: 'verified' | 'scanning' | 'quarantined';
  };
  zoom: number;
  rotation: number;
  onZoomChange: (zoom: number) => void;
  onRotationChange: (rotation: number) => void;
  onClose: () => void;
}
export type DocumentViewerRendererComponent = React.ComponentType<DocumentViewerRendererProps>;

export interface ComponentRegistryValue {
  fields: Partial<Record<FieldType | string, FieldRendererComponent>>;
  blocks: Record<string, BlockRendererComponent>;
  filePreviewRenderers: Partial<Record<string, FilePreviewRendererComponent>>;
  documentViewers: Partial<Record<string, DocumentViewerRendererComponent>>;
}

/** Resolves file renderers consistently across upload previews and the full document drawer. */
export function resolveFileRenderer<T>(
  renderers: Partial<Record<string, T>>,
  mime: string,
  fileName: string
): T | undefined {
  const normalizedMime = mime.trim().toLowerCase();
  const extension = fileName.toLowerCase().match(/\.[^.]+$/)?.[0] ?? '';
  const type = normalizedMime.includes('/') ? normalizedMime.slice(0, normalizedMime.indexOf('/')) : '';
  return renderers[normalizedMime]
    ?? renderers[extension]
    ?? (type ? renderers[`${type}/*`] : undefined)
    ?? renderers['*/*'];
}

const RegistryContext = createContext<ComponentRegistryValue>({ fields: {}, blocks: {}, filePreviewRenderers: {}, documentViewers: {} });

export const RegistryProvider: React.FC<{
  fields?: Partial<Record<FieldType | string, FieldRendererComponent>>;
  blocks?: Record<string, BlockRendererComponent>;
  /** Per-file custom viewer map, merged with any parent RegistryProvider. */
  filePreviewRenderers?: Partial<Record<string, FilePreviewRendererComponent>>;
  /** Full drawer viewers matched by exact MIME, extension, MIME wildcard, then the universal fallback. */
  documentViewers?: Partial<Record<string, DocumentViewerRendererComponent>>;
  children: React.ReactNode;
}> = ({ fields = {}, blocks = {}, filePreviewRenderers = {}, documentViewers = {}, children }) => {
  const parent = useContext(RegistryContext);
  const merged = useMemo<ComponentRegistryValue>(
    () => ({
      fields: { ...parent.fields, ...fields },
      blocks: { ...parent.blocks, ...blocks },
      filePreviewRenderers: { ...parent.filePreviewRenderers, ...filePreviewRenderers },
      documentViewers: { ...parent.documentViewers, ...documentViewers },
    }),
    [parent, fields, blocks, filePreviewRenderers, documentViewers]
  );

  return <RegistryContext.Provider value={merged}>{children}</RegistryContext.Provider>;
};

export function useComponentRegistry(): ComponentRegistryValue {
  return useContext(RegistryContext);
}
