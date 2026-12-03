import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockDestroy } = vi.hoisted(() => ({ mockDestroy: vi.fn() }));
vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: () => ({
    promise: Promise.resolve({
      numPages: 3,
      getPage: async () => ({ getViewport: () => ({ width: 600, height: 800 }) }),
    }),
    destroy: mockDestroy,
  }),
}));

import { PdfCanvasViewer } from '../plugins/doc-viewer/PdfCanvasViewer';

describe('Scrollable PDF canvas viewer', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('loads every page into one continuous reader and clamps page jumps', async () => {
    render(<PdfCanvasViewer src="blob:test-pdf" name="sample.pdf" zoom={1} rotation={0} />);
    await waitFor(() => expect(screen.getByText('Page 3')).toBeInTheDocument());
    const pageInput = screen.getByLabelText('PDF page number');
    expect(pageInput.closest('label')).toHaveTextContent('/ 3');
    fireEvent.change(pageInput, { target: { value: '99' } });
    expect(pageInput).toHaveValue(99);
    fireEvent.keyDown(pageInput, { key: 'Enter' });
    expect(pageInput).toHaveValue(3);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });
});
