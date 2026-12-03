import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { FileUploadField } from '../react/fields/file/FileUploadField';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { resolveFileRenderer } from '../react/providers/RegistryProvider';

describe('FileUploadField', () => {
  it('uses the same predictable renderer precedence for MIME, extension, type wildcard, and fallback', () => {
    const byMime = () => null;
    const byExtension = () => null;
    const byType = () => null;
    const fallback = () => null;
    const renderers = {
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': byMime,
      '.docx': byExtension,
      'application/*': byType,
      '*/*': fallback,
    };

    expect(resolveFileRenderer(renderers, 'APPLICATION/VND.OPENXMLFORMATS-OFFICEDOCUMENT.WORDPROCESSINGML.DOCUMENT', 'report.DOCX')).toBe(byMime);
    expect(resolveFileRenderer({ '.docx': byExtension, 'application/*': byType }, 'application/octet-stream', 'report.DOCX')).toBe(byExtension);
    expect(resolveFileRenderer({ 'application/*': byType, '*/*': fallback }, 'application/octet-stream', 'report.bin')).toBe(byType);
    expect(resolveFileRenderer({ '*/*': fallback }, 'application/octet-stream', 'report.bin')).toBe(fallback);
  });

  it('shows capacity and file metadata without treating arbitrary files as image thumbnails', async () => {
    const onChange = vi.fn();
    const { container } = render(
      <UIControlProvider config={uiControlConfig}>
        <FileUploadField
          field={{ kind: 'field', name: 'attachment', type: 'file', label: 'Attachment', fileConfig: { accept: ['.txt'], verifyMagicBytes: false, maxFiles: 2, minSizeBytes: 2 } }}
          path="attachment" value={[]} onChange={onChange} onBlur={() => {}} disabled={false} readOnly={false} hasError={false} inputId="attachment-field"
        />
      </UIControlProvider>
    );
    expect(screen.getByText('2 of 2 slots left')).toBeInTheDocument();
    const input = container.querySelector('input[type="file"]')!;
    expect(input).toHaveProperty('multiple', true);
    fireEvent.change(input, { target: { files: [new File(['hello'], 'notes.txt', { type: 'text/plain' })] } });
    await waitFor(() => expect(screen.getByText('notes.txt')).toBeInTheDocument());
    expect(screen.getByText('5 B')).toBeInTheDocument();
    expect(screen.getByText('1 of 2 slots left')).toBeInTheDocument();
    expect(container.querySelector('li img')).toBeNull();
    expect(onChange).toHaveBeenCalled();
  });
});
