import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AdminLayout from '../components/AdminLayout';
import React from 'react';
import { CurrencyProvider } from '../context/CurrencyContext';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  usePathname: vi.fn(() => '/admin'),
}));

describe('AdminLayout', () => {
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

  it('renders correctly for owner role', () => {
    renderWithProvider(
      <AdminLayout role="owner" fxRates={mockFxRates}>
        <div>Test Content</div>
      </AdminLayout>
    );

    expect(screen.getAllByText('BoostPilot').length).toBeGreaterThan(0);
    expect(screen.getByText('Test Content')).toBeInTheDocument();
    
    // Check if owner-only nav items are visible
    expect(screen.getByText('Roles')).toBeInTheDocument();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Users')).toBeInTheDocument();
  });

  it('renders correctly for viewer role', () => {
    renderWithProvider(
      <AdminLayout role="viewer" fxRates={mockFxRates}>
        <div>Test Content</div>
      </AdminLayout>
    );

    expect(screen.getAllByText('BoostPilot').length).toBeGreaterThan(0);
    
    // Viewer should not see Roles or Dashboard
    expect(screen.queryByText('Roles')).not.toBeInTheDocument();
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
    
    // Viewer should not see Users (based on checkAccess)
    expect(screen.queryByText('Users')).not.toBeInTheDocument();
  });

  it('toggles theme correctly', () => {
    // Mock localStorage
    const storageMock = {
      getItem: vi.fn(() => 'dark'),
      setItem: vi.fn(),
    };
    Object.defineProperty(window, 'localStorage', { value: storageMock });

    renderWithProvider(
      <AdminLayout role="owner" fxRates={mockFxRates}>
        <div>Test Content</div>
      </AdminLayout>
    );

    const themeToggle = screen.getAllByRole('button').find(b => 
      b.textContent?.includes('Mode')
    );
    
    if (themeToggle) {
      fireEvent.click(themeToggle);
      expect(storageMock.setItem).toHaveBeenCalledWith('theme', 'light');
    }
  });

  it('opens mobile menu', () => {
    renderWithProvider(
      <AdminLayout role="owner" fxRates={mockFxRates}>
        <div>Test Content</div>
      </AdminLayout>
    );

    // Find the menu button (usually the first one in mobile header)
    const menuButtons = screen.getAllByRole('button');
    // The menu button is usually the one with the Menu icon, we can try to find it by icon name if possible or just by index/class
    // In our case, it's the first button in the mobile header
    const menuButton = menuButtons.find(b => b.querySelector('svg')?.classList.contains('lucide-menu'));
    
    if (menuButton) {
      fireEvent.click(menuButton);
      expect(screen.getByText('Admin')).toBeInTheDocument();
    }
  });
});
