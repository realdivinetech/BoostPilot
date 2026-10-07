import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import UsersClient from '../components/users-client';
import React from 'react';
import { CurrencyProvider } from '@/features/admin/context/CurrencyContext';

// Mock server actions
vi.mock('@/features/users/actions', () => ({
  updateUser: vi.fn(() => Promise.resolve()),
  toggleBlockUser: vi.fn(() => Promise.resolve()),
}));

// Mock next/navigation
vi.mock('next/navigation', () => ({
  usePathname: vi.fn(() => '/admin/users'),
}));

describe('UsersClient', () => {
  const mockUsers = [
    {
      id: '1',
      telegram_id: 12345,
      username: 'testuser1',
      first_name: 'Test',
      last_name: 'User 1',
      balance: 100,
      spent_balance: 50,
      currency: 'USD',
      loyalty_tier: 'bronze',
      is_blocked: false,
      last_seen: new Date().toISOString(),
      created_at: new Date().toISOString(),
    },
    {
      id: '2',
      telegram_id: 67890,
      username: 'blockeduser',
      first_name: 'Blocked',
      last_name: 'User',
      balance: 0,
      spent_balance: 0,
      currency: 'USD',
      loyalty_tier: 'bronze',
      is_blocked: true,
      last_seen: new Date().toISOString(),
      created_at: new Date().toISOString(),
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    // Mock confirm for block/unblock
    vi.spyOn(window, 'confirm').mockImplementation(() => true);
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

  it('renders users table correctly', () => {
    renderWithProvider(<UsersClient initialUsers={mockUsers} fxRates={mockFxRates} adminRole="owner" />);

    expect(screen.getByText('Test User 1')).toBeInTheDocument();
    expect(screen.getByText('@testuser1')).toBeInTheDocument();
    const balanceCell = screen.getByText('100.00').closest('td');
    expect(balanceCell).toHaveTextContent(/USD/);
    expect(screen.getByText('Blocked')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('filters users by search query', () => {
    renderWithProvider(<UsersClient initialUsers={mockUsers} fxRates={mockFxRates} adminRole="owner" />);

    const searchInput = screen.getByPlaceholderText('Search users...');
    fireEvent.change(searchInput, { target: { value: 'blocked' } });

    expect(screen.getByText('Blocked User')).toBeInTheDocument();
    expect(screen.queryByText('Test User 1')).not.toBeInTheDocument();
  });

  it('opens edit modal and updates user', async () => {
    const { updateUser } = await import('@/features/users/actions');
    
    const { _container } = renderWithProvider(<UsersClient initialUsers={mockUsers} fxRates={mockFxRates} adminRole="owner" />);

    // Find all buttons. The edit buttons are usually the first ones in the action group.
    const buttons = screen.getAllByRole('button');
    const tableButtons = buttons.filter(b => b.closest('td'));
    
    fireEvent.click(tableButtons[0]);

    expect(screen.getByText('Edit User')).toBeInTheDocument();

    const balanceInput = screen.getByDisplayValue('100');
    fireEvent.change(balanceInput, { target: { value: '150' } });

    const updateButton = screen.getByRole('button', { name: /Update/ });
    fireEvent.click(updateButton);

    await waitFor(() => {
      expect(updateUser).toHaveBeenCalledWith('1', expect.objectContaining({ balance: 150 }));
      expect(screen.queryByText('Edit User')).not.toBeInTheDocument();
    });
  });

  it('toggles user block status', async () => {
    const { toggleBlockUser } = await import('@/features/users/actions');
    
    renderWithProvider(<UsersClient initialUsers={mockUsers} fxRates={mockFxRates} adminRole="owner" />);

    const buttons = screen.getAllByRole('button');
    const tableButtons = buttons.filter(b => b.closest('td'));
    
    // First user (index 0): Edit is tableButtons[0], Block is tableButtons[1]
    // Second user (index 1): Edit is tableButtons[2], Block is tableButtons[3]
    
    // Click block for first user
    fireEvent.click(tableButtons[1]);

    expect(window.confirm).toHaveBeenCalled();
    await waitFor(() => {
      expect(toggleBlockUser).toHaveBeenCalledWith('1', true);
    });

    // Click unblock for second user
    fireEvent.click(tableButtons[3]);
    await waitFor(() => {
      expect(toggleBlockUser).toHaveBeenCalledWith('2', false);
    });
  });
});
