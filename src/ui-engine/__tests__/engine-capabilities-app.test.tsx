import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EngineCapabilitiesApp } from '../../demo/engine/EngineCapabilitiesApp';

describe('UI engine capabilities app', () => {
  it('shows the default table and updates it from the live control panel', () => {
    render(<EngineCapabilitiesApp />);
    expect(screen.getByRole('heading', { name: 'Build the interface from capabilities' })).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('EMP-1042')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Control panel' }));
    expect(screen.getByRole('dialog', { name: 'Advanced control panel' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show skeleton loading' }));
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Loading table rows');
  });

  it('opens the shared drawer with developer configurable placement and resize', () => {
    render(<EngineCapabilitiesApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Open resizable drawer' }));
    expect(screen.getByRole('dialog', { name: 'Employee record' })).toBeInTheDocument();
    expect(screen.getByRole('separator', { name: 'Resize drawer' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Drawer placement' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('combobox', { name: 'Drawer placement' }));
    fireEvent.click(screen.getByRole('option', { name: 'left' }));
    expect(screen.getByRole('dialog', { name: 'Employee record' })).toHaveAttribute('data-side', 'left');
  });
});
