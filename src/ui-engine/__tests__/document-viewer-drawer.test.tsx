import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { DocumentViewerDrawer } from '../plugins/doc-viewer/DocumentViewerDrawer';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { RegistryProvider } from '../react/providers/RegistryProvider';

const documents = [{ id: 'memo', name: 'memo.txt', mime: 'text/plain', sizeBytes: 4, url: 'blob:memo', textContent: 'Memo' }];

describe('Global document viewer drawer controls', () => {
  it('supports keyboard resizing and placement changes when enabled globally', () => {
    render(
      <UIControlProvider config={uiControlConfig}>
        <DocumentViewerDrawer open documents={documents} onClose={() => {}} />
      </UIControlProvider>
    );
    const panel = screen.getByRole('dialog');
    const resize = screen.getByRole('separator', { name: 'Resize document viewer' });
    expect(resize).toHaveAttribute('aria-orientation', 'vertical');
    fireEvent.keyDown(resize, { key: 'ArrowLeft' });
    expect(resize).toHaveAttribute('aria-valuenow', '744');
    fireEvent.click(screen.getByRole('button', { name: 'Place viewer bottom' }));
    expect(panel.style.height).not.toBe('100%');
    expect(screen.getByRole('separator')).toHaveAttribute('aria-orientation', 'horizontal');
  });

  it('lets developers disable resize and placement controls through the shared UI config', () => {
    const config = {
      ...uiControlConfig,
      files: {
        ...uiControlConfig.files,
        viewer: { ...uiControlConfig.files.viewer, resizable: false, allowPlacementChange: false },
      },
    };
    render(
      <UIControlProvider config={config}>
        <DocumentViewerDrawer open documents={documents} onClose={() => {}} />
      </UIControlProvider>
    );
    expect(screen.queryByRole('separator', { name: 'Resize document viewer' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Place viewer left' })).not.toBeInTheDocument();
  });

  it('uses developer-registered format viewers inside the shared document drawer', () => {
    render(
      <UIControlProvider config={uiControlConfig}>
        <RegistryProvider documentViewers={{
          '.docx': ({ document, zoom, onZoomChange }) => (
            <section aria-label="Word document viewer">
              {document.name} at {zoom}
              <button onClick={() => onZoomChange(1.5)}>Custom zoom</button>
            </section>
          ),
        }}>
          <DocumentViewerDrawer
            open
            documents={[{ id: 'contract', name: 'contract.docx', mime: 'application/octet-stream', sizeBytes: 40, url: 'blob:contract' }]}
            onClose={() => {}}
          />
        </RegistryProvider>
      </UIControlProvider>
    );

    expect(screen.getByRole('region', { name: 'Word document viewer' })).toHaveTextContent('contract.docx at 1');
    fireEvent.click(screen.getByRole('button', { name: 'Custom zoom' }));
    expect(screen.getByRole('region', { name: 'Word document viewer' })).toHaveTextContent('contract.docx at 1.5');
    expect(screen.queryByText(/No built-in renderer/)).not.toBeInTheDocument();
  });
});
