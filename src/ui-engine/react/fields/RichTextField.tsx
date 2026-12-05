import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Code2,
  Eye,
  Heading2,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  Quote,
  RemoveFormatting,
  Underline,
} from 'lucide-react';
import type { FieldComponentProps } from '../providers/RegistryProvider';
import { AnchoredPopover } from '../primitives/AnchoredPopover';
import { Button, EngineButton } from '../primitives/Button';
import { EngineInput, EngineTextarea } from '../primitives/EngineInput';
import { Badge } from '../primitives/BadgeAvatar';
import {
  formatRichTextOutput,
  sanitizeHref,
  sanitizeImageSrc,
  sanitizeRichHtml,
  stripHtmlToText,
  valueToEditorHtml,
} from '../../core/engines/richtext-engine/sanitizer';

export type RichTextToolbarAction =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'heading'
  | 'list'
  | 'quote'
  | 'code'
  | 'link'
  | 'image'
  | 'clear';

const DEFAULT_TOOLBAR: RichTextToolbarAction[] = [
  'bold',
  'italic',
  'underline',
  'heading',
  'list',
  'quote',
  'code',
  'link',
  'clear',
];

function wrapSelectionOrAppend(
  editor: HTMLDivElement,
  htmlSnippet: string
): void {
  editor.focus();
  const sel = typeof window !== 'undefined' ? window.getSelection() : null;
  if (sel && sel.rangeCount > 0) {
    const range = sel.getRangeAt(0);
    if (editor.contains(range.commonAncestorContainer)) {
      range.deleteContents();
      const tpl = document.createElement('template');
      tpl.innerHTML = htmlSnippet;
      const frag = tpl.content;
      const lastNode = frag.lastChild;
      range.insertNode(frag);
      if (lastNode) {
        const nextRange = document.createRange();
        nextRange.setStartAfter(lastNode);
        nextRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(nextRange);
      }
      return;
    }
  }
  editor.innerHTML = `${editor.innerHTML}${htmlSnippet}`;
}

function getSelectedText(editor: HTMLDivElement): string {
  const sel = typeof window !== 'undefined' ? window.getSelection() : null;
  if (!sel || sel.rangeCount === 0) return '';
  const range = sel.getRangeAt(0);
  if (!editor.contains(range.commonAncestorContainer)) return '';
  return sel.toString();
}

export const RichTextField: React.FC<
  FieldComponentProps & { inputId?: string; displayMode?: 'edit' | 'detail' | 'inline-edit' }
> = React.memo(
  ({
    field,
    value,
    onChange,
    onBlur,
    disabled,
    readOnly,
    hasError,
    describedById,
    displayMode,
    inputId,
  }) => {
    const cfg = field.richTextConfig;
    const outputFormat = cfg?.outputFormat ?? 'html';
    const allowImages = Boolean(cfg?.allowImages);
    const maxLength = typeof cfg?.maxLength === 'number' && cfg.maxLength > 0 ? cfg.maxLength : undefined;
    const minHeightPx = Math.max(96, cfg?.minHeightPx ?? 160);

    const toolbarItems = useMemo(() => {
      const base = cfg?.toolbar?.length ? [...cfg.toolbar] : [...DEFAULT_TOOLBAR];
      if (allowImages && !base.includes('image')) {
        const clearIdx = base.indexOf('clear');
        if (clearIdx >= 0) base.splice(clearIdx, 0, 'image');
        else base.push('image');
      }
      return allowImages ? base : base.filter((t) => t !== 'image');
    }, [cfg?.toolbar, allowImages]);

    const editorRef = useRef<HTMLDivElement | null>(null);
    const linkBtnRef = useRef<HTMLButtonElement | null>(null);
    const imageBtnRef = useRef<HTMLButtonElement | null>(null);
    const lastEmittedRef = useRef<string | null>(null);

    const [sourceMode, setSourceMode] = useState(false);
    const [activeMarks, setActiveMarks] = useState<Record<string, boolean>>({});
    const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
    const [linkUrl, setLinkUrl] = useState('https://');
    const [linkLabel, setLinkLabel] = useState('');
    const [linkError, setLinkError] = useState<string | null>(null);

    const [imagePopoverOpen, setImagePopoverOpen] = useState(false);
    const [imageSrc, setImageSrc] = useState('https://');
    const [imageAlt, setImageAlt] = useState('');
    const [imageError, setImageError] = useState<string | null>(null);

    const rawStringValue = typeof value === 'string' ? value : value == null ? '' : String(value);
    const sanitizedPreviewHtml = useMemo(
      () => valueToEditorHtml(rawStringValue, { allowImages }),
      [rawStringValue, allowImages]
    );

    const plainText = useMemo(() => stripHtmlToText(sanitizedPreviewHtml), [sanitizedPreviewHtml]);
    const charCount = plainText.length;
    const wordCount = useMemo(() => {
      const trimmed = plainText.trim();
      return trimmed ? trimmed.split(/\s+/).length : 0;
    }, [plainText]);
    const overLimit = maxLength !== undefined && charCount > maxLength;

    // Sync incoming external value into contentEditable only when it diverges from what we emitted
    useEffect(() => {
      const editor = editorRef.current;
      if (!editor || sourceMode) return;
      if (lastEmittedRef.current === rawStringValue) return;
      const nextHtml = valueToEditorHtml(rawStringValue, { allowImages });
      if (editor.innerHTML !== nextHtml) {
        editor.innerHTML = nextHtml;
      }
      lastEmittedRef.current = rawStringValue;
    }, [rawStringValue, allowImages, sourceMode]);

    const refreshActiveMarks = useCallback(() => {
      if (typeof document === 'undefined' || typeof document.queryCommandState !== 'function') {
        return;
      }
      try {
        setActiveMarks({
          bold: document.queryCommandState('bold'),
          italic: document.queryCommandState('italic'),
          underline: document.queryCommandState('underline'),
          list: document.queryCommandState('insertUnorderedList'),
        });
      } catch {
        // Ignore queryCommandState errors in non-standard engines
      }
    }, []);

    const emitFromEditorHtml = useCallback(
      (rawHtml: string) => {
        const formatted = formatRichTextOutput(rawHtml, outputFormat, { allowImages });
        lastEmittedRef.current = formatted;
        onChange(formatted);
      },
      [outputFormat, allowImages, onChange]
    );

    const handleEditorInput = useCallback(() => {
      const editor = editorRef.current;
      if (!editor) return;
      emitFromEditorHtml(editor.innerHTML);
      refreshActiveMarks();
    }, [emitFromEditorHtml, refreshActiveMarks]);

    const handlePaste = useCallback(
      (e: React.ClipboardEvent<HTMLDivElement>) => {
        if (disabled || readOnly) return;
        const html = e.clipboardData?.getData('text/html');
        const text = e.clipboardData?.getData('text/plain');
        if (html) {
          e.preventDefault();
          const safe = sanitizeRichHtml(html, { allowImages });
          if (editorRef.current) {
            wrapSelectionOrAppend(editorRef.current, safe);
            emitFromEditorHtml(editorRef.current.innerHTML);
          }
        } else if (text !== undefined && text !== null) {
          // Let plain text paste or handle explicitly so no stray HTML leaks
          const hasTagLike = /<[^>]+>/.test(text);
          if (hasTagLike) {
            e.preventDefault();
            const safe = sanitizeRichHtml(text, { allowImages });
            if (editorRef.current) {
              wrapSelectionOrAppend(editorRef.current, safe);
              emitFromEditorHtml(editorRef.current.innerHTML);
            }
          }
        }
      },
      [disabled, readOnly, allowImages, emitFromEditorHtml]
    );

    const runCommand = useCallback(
      (action: RichTextToolbarAction) => {
        if (disabled || readOnly) return;
        const editor = editorRef.current;
        if (!editor) return;
        editor.focus();

        if (action === 'link') {
          setLinkError(null);
          setLinkLabel(getSelectedText(editor));
          setLinkUrl('https://');
          setImagePopoverOpen(false);
          setLinkPopoverOpen((prev) => !prev);
          return;
        }
        if (action === 'image') {
          setImageError(null);
          setImageSrc('https://');
          setImageAlt('');
          setLinkPopoverOpen(false);
          setImagePopoverOpen((prev) => !prev);
          return;
        }

        const exec = (cmd: string, arg?: string): boolean => {
          if (typeof document.execCommand !== 'function') return false;
          try {
            return document.execCommand(cmd, false, arg);
          } catch {
            return false;
          }
        };

        const selected = getSelectedText(editor);

        switch (action) {
          case 'bold': {
            if (!exec('bold') || !editor.innerHTML.includes('<')) {
              wrapSelectionOrAppend(editor, `<strong>${selected || 'Bold text'}</strong>`);
            }
            break;
          }
          case 'italic': {
            if (!exec('italic') || !editor.innerHTML.includes('<')) {
              wrapSelectionOrAppend(editor, `<em>${selected || 'Italic text'}</em>`);
            }
            break;
          }
          case 'underline': {
            if (!exec('underline') || !editor.innerHTML.includes('<')) {
              wrapSelectionOrAppend(editor, `<u>${selected || 'Underlined text'}</u>`);
            }
            break;
          }
          case 'heading': {
            if (!exec('formatBlock', '<h2>')) {
              wrapSelectionOrAppend(editor, `<h2>${selected || 'Heading'}</h2>`);
            }
            break;
          }
          case 'list': {
            if (!exec('insertUnorderedList')) {
              wrapSelectionOrAppend(editor, `<ul><li>${selected || 'List item'}</li></ul>`);
            }
            break;
          }
          case 'quote': {
            if (!exec('formatBlock', '<blockquote>')) {
              wrapSelectionOrAppend(editor, `<blockquote>${selected || 'Quote'}</blockquote>`);
            }
            break;
          }
          case 'code': {
            wrapSelectionOrAppend(editor, `<code>${selected || 'code'}</code>`);
            break;
          }
          case 'clear': {
            exec('removeFormat');
            const stripped = stripHtmlToText(editor.innerHTML);
            editor.innerHTML = stripped ? `<p>${stripped.replace(/\n/g, '<br />')}</p>` : '';
            break;
          }
        }

        emitFromEditorHtml(editor.innerHTML);
        refreshActiveMarks();
      },
      [disabled, readOnly, emitFromEditorHtml, refreshActiveMarks]
    );

    const handleInsertLink = () => {
      const safe = sanitizeHref(linkUrl);
      if (!safe) {
        setLinkError('Enter a valid http(s), mailto, tel, or relative URL.');
        return;
      }
      const editor = editorRef.current;
      if (!editor) return;
      const text = (linkLabel.trim() || safe)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      wrapSelectionOrAppend(
        editor,
        `<a href="${safe.replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer">${text}</a>`
      );
      emitFromEditorHtml(editor.innerHTML);
      setLinkPopoverOpen(false);
    };

    const handleInsertImage = () => {
      const safe = sanitizeImageSrc(imageSrc);
      if (!safe) {
        setImageError('Only https://, http://, /path, or raster base64 images are allowed.');
        return;
      }
      const editor = editorRef.current;
      if (!editor) return;
      const alt = imageAlt.trim().replace(/"/g, '&quot;');
      wrapSelectionOrAppend(
        editor,
        `<img src="${safe.replace(/"/g, '&quot;')}" alt="${alt}" />`
      );
      emitFromEditorHtml(editor.innerHTML);
      setImagePopoverOpen(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (disabled || readOnly) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey) {
        const key = e.key.toLowerCase();
        if (key === 'b') {
          e.preventDefault();
          runCommand('bold');
        } else if (key === 'i') {
          e.preventDefault();
          runCommand('italic');
        } else if (key === 'u') {
          e.preventDefault();
          runCommand('underline');
        }
      }
    };

    // Detail mode: clean read-only formatted surface
    if (displayMode === 'detail' || readOnly) {
      return (
        <div
          id={inputId}
          aria-describedby={describedById}
          data-testid="richtext-detail-view"
          className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/50 px-3.5 py-2.5 text-sm text-[var(--uie-text-primary)] leading-relaxed [&_h1]:text-lg [&_h1]:font-bold [&_h2]:text-base [&_h2]:font-bold [&_h3]:text-sm [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-[var(--uie-accent-primary)] [&_blockquote]:pl-3 [&_blockquote]:italic [&_code]:rounded [&_code]:bg-[var(--uie-bg-surface)] [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_a]:text-[var(--uie-accent-primary)] [&_a]:underline"
          style={{ minHeight: readOnly ? minHeightPx : undefined }}
          dangerouslySetInnerHTML={{
            __html:
              sanitizedPreviewHtml ||
              `<span class="text-[var(--uie-text-muted)]">${field.placeholder || 'No content'}</span>`,
          }}
        />
      );
    }

    const toolbarMeta: Record<
      RichTextToolbarAction,
      { label: string; icon: React.ReactNode }
    > = {
      bold: { label: 'Bold (Ctrl+B)', icon: <Bold className="w-3.5 h-3.5" /> },
      italic: { label: 'Italic (Ctrl+I)', icon: <Italic className="w-3.5 h-3.5" /> },
      underline: { label: 'Underline (Ctrl+U)', icon: <Underline className="w-3.5 h-3.5" /> },
      heading: { label: 'Heading', icon: <Heading2 className="w-3.5 h-3.5" /> },
      list: { label: 'Bullet List', icon: <List className="w-3.5 h-3.5" /> },
      quote: { label: 'Blockquote', icon: <Quote className="w-3.5 h-3.5" /> },
      code: { label: 'Inline Code', icon: <Code2 className="w-3.5 h-3.5" /> },
      link: { label: 'Insert Link', icon: <Link2 className="w-3.5 h-3.5" /> },
      image: { label: 'Insert Image', icon: <ImageIcon className="w-3.5 h-3.5" /> },
      clear: { label: 'Clear Formatting', icon: <RemoveFormatting className="w-3.5 h-3.5" /> },
    };

    return (
      <div
        className={`uie-specialty-input rounded-[var(--uie-radius-md)] border transition-colors bg-[var(--uie-bg-surface)] ${
          hasError || overLimit
            ? 'border-[var(--uie-danger)] ring-1 ring-[var(--uie-danger)]/30'
            : 'border-[var(--uie-border-default)] focus-within:border-[var(--uie-accent-primary)] focus-within:ring-2 focus-within:ring-[var(--uie-accent-primary)]/15'
        } ${disabled ? 'opacity-60 pointer-events-none' : ''}`}
      >
        {/* Formatting Toolbar */}
        <div
          role="toolbar"
          aria-label={`${field.label || 'Rich Text'} formatting toolbar`}
          className="flex flex-wrap items-center justify-between gap-1 px-2 py-1.5 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/60 rounded-t-[var(--uie-radius-md)]"
        >
          <div className="flex flex-wrap items-center gap-0.5">
            {toolbarItems.map((action) => {
              const meta = toolbarMeta[action];
              const isActive = Boolean(activeMarks[action]);
              const btnRef =
                action === 'link'
                  ? linkBtnRef
                  : action === 'image'
                    ? imageBtnRef
                    : undefined;
              return (
                <EngineButton
                  key={action}
                  ref={btnRef}
                  aria-label={meta.label}
                  title={meta.label}
                  aria-pressed={isActive || undefined}
                  disabled={disabled || sourceMode}
                  onClick={() => runCommand(action)}
                  className={`inline-flex items-center justify-center w-7 h-7 rounded-[var(--uie-radius-sm)] text-xs transition-colors ${
                    isActive
                      ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                      : 'text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-surface)] hover:text-[var(--uie-text-primary)]'
                  }`}
                >
                  {meta.icon}
                </EngineButton>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <Badge tone="neutral">{outputFormat.toUpperCase()}</Badge>
            <EngineButton
              aria-label={sourceMode ? 'Switch to Visual editor' : 'Inspect sanitized source'}
              onClick={() => setSourceMode((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2 h-7 rounded-[var(--uie-radius-sm)] text-[11px] font-medium transition-colors ${
                sourceMode
                  ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
                  : 'text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-surface)]'
              }`}
            >
              <Eye className="w-3 h-3" />
              {sourceMode ? 'Visual' : 'Source'}
            </EngineButton>
          </div>
        </div>

        {/* Link Insert Popover */}
        <AnchoredPopover
          open={linkPopoverOpen}
          anchorRef={linkBtnRef}
          gap={6}
          minWidthPx={260}
          className="p-3 bg-[var(--uie-bg-surface)] border border-[var(--uie-border-default)] rounded-[var(--uie-radius-md)] shadow-lg space-y-2"
        >
          <div className="text-xs font-semibold text-[var(--uie-text-primary)]">Insert Link</div>
          <EngineInput
            type="url"
            size="sm"
            aria-label="Link URL"
            placeholder="https://example.com"
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              setLinkError(null);
            }}
          />
          <EngineInput
            type="text"
            size="sm"
            aria-label="Link label"
            placeholder="Optional link text"
            value={linkLabel}
            onChange={(e) => setLinkLabel(e.target.value)}
          />
          {linkError && (
            <div role="alert" className="text-[11px] text-[var(--uie-danger)]">
              {linkError}
            </div>
          )}
          <div className="flex justify-end gap-1.5 pt-1">
            <Button size="xs" variant="ghost" intent="neutral" onClick={() => setLinkPopoverOpen(false)}>
              Cancel
            </Button>
            <Button size="xs" variant="solid" intent="primary" onClick={handleInsertLink}>
              Insert
            </Button>
          </div>
        </AnchoredPopover>

        {/* Image Insert Popover */}
        <AnchoredPopover
          open={imagePopoverOpen}
          anchorRef={imageBtnRef}
          gap={6}
          minWidthPx={260}
          className="p-3 bg-[var(--uie-bg-surface)] border border-[var(--uie-border-default)] rounded-[var(--uie-radius-md)] shadow-lg space-y-2"
        >
          <div className="text-xs font-semibold text-[var(--uie-text-primary)]">Insert Image</div>
          <EngineInput
            type="url"
            size="sm"
            aria-label="Image URL"
            placeholder="https://..."
            value={imageSrc}
            onChange={(e) => {
              setImageSrc(e.target.value);
              setImageError(null);
            }}
          />
          <EngineInput
            type="text"
            size="sm"
            aria-label="Image alt text"
            placeholder="Alt description"
            value={imageAlt}
            onChange={(e) => setImageAlt(e.target.value)}
          />
          {imageError && (
            <div role="alert" className="text-[11px] text-[var(--uie-danger)]">
              {imageError}
            </div>
          )}
          <div className="flex justify-end gap-1.5 pt-1">
            <Button size="xs" variant="ghost" intent="neutral" onClick={() => setImagePopoverOpen(false)}>
              Cancel
            </Button>
            <Button size="xs" variant="solid" intent="primary" onClick={handleInsertImage}>
              Insert
            </Button>
          </div>
        </AnchoredPopover>

        {/* Editable Surface or Source View */}
        {sourceMode ? (
          <div className="p-2.5">
            <EngineTextarea
              id={inputId}
              aria-describedby={describedById}
              aria-label={`${field.label || 'Rich Text'} source`}
              value={rawStringValue}
              onChange={(e) => {
                const next = formatRichTextOutput(e.target.value, outputFormat, { allowImages });
                lastEmittedRef.current = next;
                onChange(next);
              }}
              onBlur={onBlur}
              rows={Math.max(4, Math.round(minHeightPx / 28))}
              className="font-mono text-xs"
            />
          </div>
        ) : (
          <div className="relative">
            {!plainText && field.placeholder && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-2.5 left-3.5 text-sm text-[var(--uie-text-muted)]"
              >
                {field.placeholder}
              </div>
            )}
            <div
              ref={editorRef}
              id={inputId}
              role="textbox"
              aria-multiline="true"
              aria-label={field.label || 'Rich text editor'}
              aria-describedby={describedById}
              aria-invalid={hasError || overLimit || undefined}
              contentEditable={!disabled && !readOnly}
              suppressContentEditableWarning
              onInput={handleEditorInput}
              onKeyUp={refreshActiveMarks}
              onMouseUp={refreshActiveMarks}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              onBlur={onBlur}
              style={{ minHeight: `${minHeightPx}px` }}
              className="px-3.5 py-2.5 text-sm text-[var(--uie-text-primary)] outline-none leading-relaxed [&_h1]:text-lg [&_h1]:font-bold [&_h2]:text-base [&_h2]:font-bold [&_h3]:text-sm [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-[var(--uie-accent-primary)] [&_blockquote]:pl-3 [&_blockquote]:italic [&_code]:rounded [&_code]:bg-[var(--uie-bg-subtle)] [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_a]:text-[var(--uie-accent-primary)] [&_a]:underline"
            />
          </div>
        )}

        {/* Footer telemetry bar */}
        <div className="flex items-center justify-between px-3 py-1 border-t border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/30 text-[11px] text-[var(--uie-text-muted)] rounded-b-[var(--uie-radius-md)]">
          <span>
            {wordCount} {wordCount === 1 ? 'word' : 'words'} • {charCount} chars
          </span>
          {maxLength !== undefined && (
            <span className={overLimit ? 'text-[var(--uie-danger)] font-semibold' : undefined}>
              {charCount} / {maxLength}
            </span>
          )}
        </div>
      </div>
    );
  }
);

RichTextField.displayName = 'RichTextField';
