import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import OrdersClient from '../components/orders-client';
import React from 'react';
import { CurrencyProvider } from '@/features/admin/context/CurrencyContext';

// Mock server actions
vi.mock('@/features/orders/actions', () => ({
  updateOrderStatus: vi.fn(() => Promise.resolve({ success: true })),
}));

describe('OrdersClient', () => {
  const mockOrders = [
    {
      id: 'ord_1',
      service_id: 1,
      link: 'https://example.com/1',
      quantity: 100,
      status: 'pending',
      cost: 1.0,
      charge: 1.1,
      currency: 'USD',
      created_at: new Date().toISOString(),
      users: { username: 'user1', currency: 'USD' },
      service: { name: 'Service 1' }
    },
    {
      id: 'ord_2',
      service_id: 2,
      link: 'https://example.com/2',
      quantity: 500,
      status: 'completed',
      cost: 5.0,
      charge: 5.5,
      currency: 'USD',
      created_at: new Date().toISOString(),
      users: [{ username: 'user2', currency: 'USD' }], // Test array format
      service: { name: 'Service 2' }
    }
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockFxRates = [
    { target_currency: 'NGN', rate: 1500, spread_pct: 0 },
    { target_currency: 'EUR', rate: 0.9, spread_pct: 0 },
  ];

  const renderWithProvider = (ui: React.ReactElement) => {
    return render(
      <CurrencyProvider>
        {ui}
      </CurrencyProvider>
    );
  };

  it('renders orders table correctly', () => {
    renderWithProvider(<OrdersClient initialOrders={mockOrders} fxRates={mockFxRates} role="owner" />);

    expect(screen.getByText(/ord_1/)).toBeInTheDocument();
    expect(screen.getByText(/ord_2/)).toBeInTheDocument();
    expect(screen.getByText('Service 1')).toBeInTheDocument();
    expect(screen.getByText('Service 2')).toBeInTheDocument();
    expect(screen.getByText('@user1')).toBeInTheDocument();
    expect(screen.getByText('@user2')).toBeInTheDocument();
  });

  it('filters orders by search query', () => {
    renderWithProvider(<OrdersClient initialOrders={mockOrders} fxRates={mockFxRates} />);

    const searchInput = screen.getByPlaceholderText('Search orders...');
    fireEvent.change(searchInput, { target: { value: 'user2' } });

    expect(screen.getByText(/ord_2/)).toBeInTheDocument();
    expect(screen.queryByText(/ord_1/)).not.toBeInTheDocument();
  });

  it('opens edit modal and updates order status', async () => {
    const { updateOrderStatus } = await import('@/features/orders/actions');
    
    renderWithProvider(<OrdersClient initialOrders={mockOrders} fxRates={mockFxRates} />);

    // Use a more robust way to find the edit button
    const editButtons = screen.getAllByRole('button').filter(btn => 
      btn.querySelector('svg')
    );
    fireEvent.click(editButtons[0]);

    expect(screen.getByText('Update Status')).toBeInTheDocument();

    // Select new status (modal combobox)
    const statusSelect = screen.getByLabelText('Order status');
    fireEvent.change(statusSelect, { target: { value: 'processing' } });

    const saveButton = screen.getByRole('button', { name: /Save Changes/ });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(updateOrderStatus).toHaveBeenCalledWith('ord_1', 'processing', null, null);
      expect(screen.queryByText('Edit Order Status')).not.toBeInTheDocument();
    });
  });
});
