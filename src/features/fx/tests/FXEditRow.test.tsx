import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import FXEditRow from '../components/FXEditRow';
import React from 'react';

// Mock server actions
vi.mock('../actions', () => ({
  updateFXRate: vi.fn(() => Promise.resolve({ success: true })),
}));

describe('FXEditRow', () => {
  const mockRate = {
    base_currency: 'USD',
    target_currency: 'EUR',
    rate: 0.92,
    spread_pct: 2,
    source: 'manual',
    updated_at: new Date().toISOString(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders correctly in view mode', () => {
    render(
      <table>
        <tbody>
          <FXEditRow rate={mockRate} />
        </tbody>
      </table>
    );

    expect(screen.getByText('USD')).toBeInTheDocument();
    expect(screen.getByText('EUR')).toBeInTheDocument();
    expect(screen.getByText('0.92')).toBeInTheDocument();
    expect(screen.getByText('2%')).toBeInTheDocument();
    expect(screen.getByText('manual')).toBeInTheDocument();
  });

  it('switches to edit mode on click', () => {
    render(
      <table>
        <tbody>
          <FXEditRow rate={mockRate} />
        </tbody>
      </table>
    );

    const editButton = screen.getByRole('button');
    fireEvent.click(editButton);

    expect(screen.getByDisplayValue('0.92')).toBeInTheDocument();
    expect(screen.getByDisplayValue('2')).toBeInTheDocument();
    // Check for check and x icons (buttons)
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(2); // Check and Cancel
  });

  it('calls updateFXRate on save and returns to view mode', async () => {
    const { updateFXRate } = await import('../actions');
    render(
      <table>
        <tbody>
          <FXEditRow rate={mockRate} />
        </tbody>
      </table>
    );

    fireEvent.click(screen.getByRole('button')); // Enter edit mode

    const rateInput = screen.getByDisplayValue('0.92');
    fireEvent.change(rateInput, { target: { value: '0.95' } });

    const saveButton = screen.getAllByRole('button')[0]; // Check button
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(updateFXRate).toHaveBeenCalledWith('EUR', 0.95, 2);
      expect(screen.queryByDisplayValue('0.95')).not.toBeInTheDocument();
      // Should show the new rate (though it won't reflect the change in this test without re-render with new props,
      // but it should at least be back in view mode which shows the original prop 0.92)
      expect(screen.getByText('0.92')).toBeInTheDocument();
    });
  });

  it('cancels editing', () => {
    render(
      <table>
        <tbody>
          <FXEditRow rate={mockRate} />
        </tbody>
      </table>
    );

    fireEvent.click(screen.getByRole('button')); // Enter edit mode
    
    const cancelButton = screen.getAllByRole('button')[1]; // X button
    fireEvent.click(cancelButton);

    expect(screen.queryByDisplayValue('0.92')).not.toBeInTheDocument();
    expect(screen.getByText('0.92')).toBeInTheDocument();
  });
});
