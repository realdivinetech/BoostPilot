import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ProvidersClient from '../components/providers-client';
import React from 'react';

// Mock server actions
vi.mock('@/features/providers/actions', () => ({
  createProvider: vi.fn(),
  updateProvider: vi.fn(),
  deleteProvider: vi.fn(),
}));

// Mock api client
vi.mock('@/lib/api/client', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
}));

const mockProviders = [
  {
    id: 1,
    name: 'Provider 1',
    api_url: 'https://api.example.com',
    api_key: 'key1',
    status: 'active',
    latency_ms: 100,
    error_rate: 0,
    markup_pct: 10,
    balance: 100.50,
    currency: 'USD'
  }
];

describe('ProvidersClient', () => {
  it('renders initial providers', () => {
    render(<ProvidersClient initialProviders={mockProviders} platforms={[]} />);
    
    expect(screen.getByText('Provider 1')).toBeInTheDocument();
    expect(screen.getByText(/10% Base Markup/i)).toBeInTheDocument();
    expect(screen.getByText(/100.50 USD/)).toBeInTheDocument();
  });

  it('opens add provider modal', () => {
    render(<ProvidersClient initialProviders={mockProviders} platforms={[]} />);
    
    const addButton = screen.getByText('Add Provider');
    fireEvent.click(addButton);
    
    expect(screen.getByText('New Provider')).toBeInTheDocument();
  });

  it('opens edit provider modal', () => {
    render(<ProvidersClient initialProviders={mockProviders} platforms={[]} />);
    
    // Find the edit button (pencil icon)
    const editButtons = screen.getAllByRole('button').filter(btn => btn.querySelector('.lucide-pencil'));
    fireEvent.click(editButtons[0]);
    
    expect(screen.getByText('Edit Provider')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Provider 1')).toBeInTheDocument();
  });

  it('opens browser and shows services', async () => {
    const { apiGet } = await import('@/lib/api/client');
    (apiGet as any).mockResolvedValue({
      services: [
        { 
          provider_service_id: '101', 
          name: 'Browser Service 1', 
          rate_per_1000_base: 1.5, 
          min_qty: 10, 
          max_qty: 1000, 
          type: 'Default', 
          category: 'Cat' 
        }
      ]
    });

    render(<ProvidersClient initialProviders={mockProviders} platforms={[]} />);
    
    // Find browser button (search icon)
    const browserButtons = screen.getAllByRole('button').filter(btn => btn.querySelector('.lucide-search'));
    fireEvent.click(browserButtons[0]);
    
    await waitFor(() => {
      expect(screen.getByText('Service Browser')).toBeInTheDocument();
      expect(screen.getByText('Browser Service 1')).toBeInTheDocument();
    });
  });

  it('calls deleteProvider when delete button is clicked', async () => {
    const { deleteProvider } = await import('@/features/providers/actions');
    
    render(<ProvidersClient initialProviders={mockProviders} platforms={[]} />);
    
    const deleteButtons = screen.getAllByRole('button').filter(btn => btn.querySelector('.lucide-trash2'));
    fireEvent.click(deleteButtons[0]);
    expect(deleteProvider).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete Provider 1' }));
    expect(deleteProvider).toHaveBeenCalledWith(1);
  });
});
