import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ShowcaseCalendarPreview } from '../../demo/showcase/views/ShowcaseCalendarPreview';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { SHOWCASE_CONTROL_CONFIG } from '../../demo/showcase/showcase.config';

function setup() {
  return render(<UIControlProvider config={SHOWCASE_CONTROL_CONFIG} scope="root"><ShowcaseCalendarPreview /></UIControlProvider>);
}
describe('Vanguard calendar full preview', () => {
  it('uses custom controls, switches all five views, and applies calendar settings', () => {
    const { container } = setup();
    expect(container.querySelector('select')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Search calendar' })).toHaveClass('uie-input-el');
    for (const label of ['Day', 'Week', 'Year', 'Agenda', 'Month']) {
      fireEvent.click(screen.getByRole('combobox', { name: 'Calendar view' }));
      fireEvent.click(screen.getByRole('option', { name: label }));
      expect(screen.getByRole('combobox', { name: 'Calendar view' })).toHaveTextContent(label);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Customize calendar' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Compact events' }));
    expect(screen.getByRole('region', { name: 'Schedule calendar' })).toHaveClass('sc-compact');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Start week on Monday' }));
    expect(container.querySelector('.sc-weekday')).toHaveTextContent('Mon');
  });
  it('adds, inspects, removes, and resets sample events in the empty scenario', () => {
    setup();
    fireEvent.click(screen.getByRole('combobox', { name: 'Sample dataset' }));
    fireEvent.click(screen.getByRole('option', { name: /Empty calendar/ }));
    expect(screen.getByText('0 sample events loaded')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Book on 2026-12-05' }));
    const selected = screen.getByRole('region', { name: 'Selected calendar event' });
    expect(within(selected).getByText('New coverage shift')).toBeInTheDocument();
    expect(screen.getByText('1 sample events loaded')).toBeInTheDocument();
    fireEvent.click(within(selected).getByRole('button', { name: 'Remove sample event' }));
    expect(screen.getByText('0 sample events loaded')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Read-only preview' }));
    expect(screen.queryByRole('button', { name: 'Book on 2026-12-05' })).not.toBeInTheDocument();
  });
});
