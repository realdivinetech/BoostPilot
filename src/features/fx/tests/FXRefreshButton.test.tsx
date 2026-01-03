import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import FXRefreshButton from '../components/FXRefreshButton';
import React from 'react';

// Mock server actions
vi.mock('../actions', () => ({
  refreshFXRates: vi.fn(() => Promise.resolve({ success: true })),
}));

describe('FXRefreshButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders correctly', () => {
    render(<FXRefreshButton />);
    expect(screen.getByRole('button', { name: /Refresh Rates/i })).toBeInTheDocument();
  });

  it('calls refreshFXRates on click and shows loading state', async () => {
    const { refreshFXRates } = await import('../actions');
    render(<FXRefreshButton />);
    
    const button = screen.getByRole('button', { name: /Refresh Rates/i });
    fireEvent.click(button);

    expect(button).toBeDisabled();
    expect(screen.getByText(/Updating\.\.\./i)).toBeInTheDocument();

    await waitFor(() => {
      expect(refreshFXRates).toHaveBeenCalled();
      expect(button).not.toBeDisabled();
      expect(screen.getByText(/Refresh Rates/i)).toBeInTheDocument();
    });
  });
});
