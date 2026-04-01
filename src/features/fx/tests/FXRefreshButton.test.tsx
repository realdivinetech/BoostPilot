import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import FXRefreshButton from '../components/FXRefreshButton';
import React from 'react';

// Mock server actions
vi.mock('../actions', () => ({
  refreshFXRates: vi.fn(() => Promise.resolve({ success: true })),
  getLastFXAutoRefresh: vi.fn(() => Promise.resolve(new Date().toISOString())),
}));

describe('FXRefreshButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders correctly', async () => {
    render(<FXRefreshButton />);
    expect(await screen.findByRole('button', { name: /Refresh FX Rates/i })).toBeInTheDocument();
    expect(await screen.findByText(/Last Auto Refresh/i)).toBeInTheDocument();
  });

  it('calls refreshFXRates on click and shows loading state', async () => {
    const { refreshFXRates } = await import('../actions');
    render(<FXRefreshButton />);

    const button = await screen.findByRole('button', { name: /Refresh FX Rates/i });
    fireEvent.click(button);

    expect(button).toBeDisabled();
    expect(screen.getByText(/Updating Rates\.{3}/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(refreshFXRates).toHaveBeenCalled();
      expect(button).not.toBeDisabled();
      expect(screen.getByText(/Refresh FX Rates/i)).toBeInTheDocument();
    });
  });
});
