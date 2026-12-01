import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { ImageMarkerField } from '../react/fields/ImageMarkerField';
import type { FieldNode } from '../core/schemas/form.schema';
import type { ImageMarkerValue } from '../core/engines/annotation-engine/image-markers';

function Harness({ config }: { config: NonNullable<FieldNode['imageMarkerConfig']> }) {
  const [value, setValue] = useState<ImageMarkerValue>({ imageUrl: '/inspection.png', markers: [] });
  return <UIControlProvider config={uiControlConfig}>
    <ImageMarkerField inputId="annotation-test" path="inspection" value={value}
      field={{ kind: 'field', name: 'inspection', type: 'image-marker', label: 'Inspection', imageMarkerConfig: config }}
      onChange={(next) => setValue(next as ImageMarkerValue)} onBlur={() => {}}
      disabled={false} readOnly={false} hasError={false} />
    <pre data-testid="annotation-value">{JSON.stringify(value)}</pre>
  </UIControlProvider>;
}

describe('Domain-neutral configurable image annotations', () => {
  it('limits tools and categories, enforces marker limits, and saves structured values through an adapter', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render(<Harness config={{ allowedShapes: ['pin'], toolLabels: { pin: 'Defect' },
      severityOptions: [{ value: 'review', label: 'Needs review' }],
      statusOptions: [{ value: 'open', label: 'Open' }], categories: ['Packaging'],
      maxMarkers: 1, allowDeleteMarkers: false, allowImageUpload: false, dataSource: { save } }} />);
    expect(screen.getByRole('button', { name: 'Defect' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Circle' })).not.toBeInTheDocument();
    const canvas = screen.getByRole('region', { name: 'Interactive image marking canvas' });
    fireEvent.click(canvas);
    expect(screen.getByLabelText('Annotation title')).toHaveValue('Annotation #1');
    expect(screen.queryByRole('button', { name: /Delete Annotation/ })).not.toBeInTheDocument();
    fireEvent.click(canvas);
    expect(screen.getByRole('alert')).toHaveTextContent('Maximum annotations reached.');
    fireEvent.click(screen.getByRole('button', { name: 'Save annotations' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Annotations saved.'));
    const [payload, signal] = save.mock.calls[0];
    expect(payload.markers).toHaveLength(1);
    expect(payload.markers[0]).toMatchObject({ shape: 'pin', category: 'Packaging', status: 'open', severity: 'review' });
    expect(signal).toBeInstanceOf(AbortSignal);
  });

  it('loads remote image choices, reports save errors, and aborts loading on unmount', async () => {
    const loadImages = vi.fn().mockResolvedValue([
      { id: 'one', label: 'Front', imageUrl: '/front.png' },
      { id: 'two', label: 'Back', imageUrl: '/back.png' },
    ]);
    const save = vi.fn().mockRejectedValue(new Error('Version conflict - reload before saving.'));
    const result = render(<Harness config={{ dataSource: { loadImages, save } }} />);
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Reference image' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Save annotations' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Version conflict'));
    const signal = loadImages.mock.calls[0][0] as AbortSignal;
    result.unmount();
    expect(signal.aborted).toBe(true);
  });
});

it('stores the backend image URL instead of embedding upload data in the form payload', async () => {
  const uploadImage = vi.fn().mockResolvedValue({ imageUrl: '/assets/uploaded-7.png', label: 'Inspection 7' });
  const save = vi.fn().mockResolvedValue(undefined);
  render(<Harness config={{ dataSource: { uploadImage, save } }} />);
  fireEvent.change(screen.getByLabelText('Upload annotation image'), {
    target: { files: [new File(['test'], 'inspection.png', { type: 'image/png' })] },
  });
  await waitFor(() => expect(screen.getByAltText('Inspection 7')).toHaveAttribute('src', '/assets/uploaded-7.png'));
  fireEvent.click(screen.getByRole('button', { name: 'Save annotations' }));
  await waitFor(() => expect(save).toHaveBeenCalled());
  expect(save.mock.calls[0][0]).toMatchObject({ imageUrl: '/assets/uploaded-7.png', imageLabel: 'Inspection 7', markers: [] });
  expect(uploadImage.mock.calls[0][1]).toBeInstanceOf(AbortSignal);
});

it('draws directional arrows, moves markers, and resizes shapes without duplicate click creation', () => {
  vi.stubGlobal('PointerEvent', MouseEvent);
  try {
    render(<Harness config={{ allowedShapes: ['arrow', 'box'], categories: ['Surface'] }} />);
    const canvas = screen.getByRole('region', { name: 'Interactive image marking canvas' });
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 400, height: 200, right: 400, bottom: 200, x: 0, y: 0, toJSON: () => ({}) });
    const read = () => JSON.parse(screen.getByTestId('annotation-value').textContent!) as ImageMarkerValue;
    fireEvent.pointerDown(canvas, { clientX: 40, clientY: 20 });
    fireEvent.pointerMove(canvas, { clientX: 300, clientY: 120 });
    fireEvent.pointerUp(canvas);
    fireEvent.click(canvas);
    expect(read().markers).toHaveLength(1);
    expect(read().markers[0]).toMatchObject({ shape: 'arrow', x: 10, y: 10, endX: 75, endY: 60 });
    expect(canvas.querySelector('[data-direction-marker]')).toBeTruthy();
    const marker = screen.getByRole('button', { name: 'Select marker 1: Annotation #1' });
    fireEvent.pointerDown(marker, { clientX: 40, clientY: 20 });
    fireEvent.pointerMove(canvas, { clientX: 80, clientY: 40 });
    fireEvent.pointerUp(canvas);
    expect(read().markers[0]).toMatchObject({ x: 20, y: 20, endX: 85, endY: 70 });
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Drag arrow endpoint' }), { clientX: 340, clientY: 140 });
    fireEvent.pointerMove(canvas, { clientX: 360, clientY: 160 });
    fireEvent.pointerUp(canvas);
    expect(read().markers[0]).toMatchObject({ endX: 90, endY: 80 });
    fireEvent.click(screen.getByRole('button', { name: 'Box Highlight' }));
    fireEvent.pointerDown(canvas, { clientX: 80, clientY: 40 });
    fireEvent.pointerMove(canvas, { clientX: 200, clientY: 120 });
    fireEvent.pointerUp(canvas);
    expect(read().markers[1]).toMatchObject({ shape: 'box', x: 35, y: 40, widthPct: 30, heightPct: 40 });
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Resize selected shape' }), { clientX: 200, clientY: 120 });
    fireEvent.pointerMove(canvas, { clientX: 260, clientY: 150 });
    fireEvent.pointerUp(canvas);
    expect(read().markers[1]).toMatchObject({ widthPct: 60, heightPct: 70 });
  } finally { vi.unstubAllGlobals(); }
});
