import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PromotionsClient from '../components/promotions-client';
import React from 'react';
import { CurrencyProvider } from '@/features/admin/context/CurrencyContext';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: vi.fn(),
  }),
}));

// Mock server actions
vi.mock('../actions', () => ({
  createPromotion: vi.fn(),
  updatePromotion: vi.fn(),
  deletePromotion: vi.fn(),
}));

const mockPromos = [
  {
    id: 'promo_1',
    code: 'SAVE10',
    type: 'percent' as const,
    discount_value: 10,
    max_uses: 100,
    per_user_limit: 1,
    min_order_amount: 0,
    current_uses: 0,
    expires_at: '2023-12-31',
    is_active: true,
    created_at: '2023-01-01'
  }
];

describe('PromotionsClient', () => {
  const renderWithProvider = (ui: React.ReactElement) => {
    return render(
      <CurrencyProvider>
        {ui}
      </CurrencyProvider>
    );
  };

  it('renders correctly and shows promotions', () => {
    renderWithProvider(<PromotionsClient initialPromos={mockPromos} />);
    
    expect(screen.getByText('SAVE10')).toBeInTheDocument();
    expect(screen.getByText('10%')).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
  });

  it('opens add promotion modal', () => {
    renderWithProvider(<PromotionsClient initialPromos={mockPromos} />);
    
    const addButton = screen.getByText('Add Promotion');
    fireEvent.click(addButton);
    
    expect(screen.getByText('New Promotion')).toBeInTheDocument();
  });

  it('opens edit promotion modal', () => {
    renderWithProvider(<PromotionsClient initialPromos={mockPromos} />);
    
    // Find the edit button (pencil icon)
    const editButtons = screen.getAllByRole('button').filter(btn => btn.querySelector('.lucide-pencil'));
    fireEvent.click(editButtons[0]);
    
    expect(screen.getByText('Edit Promotion')).toBeInTheDocument();
    expect(screen.getByDisplayValue('SAVE10')).toBeInTheDocument();
  });

  it('calls deletePromotion when delete button is clicked', async () => {
    const { deletePromotion } = await import('../actions');
    (deletePromotion as any).mockResolvedValue({ success: true });
    window.confirm = vi.fn(() => true);
    
    renderWithProvider(<PromotionsClient initialPromos={mockPromos} />);
    
    const deleteButtons = screen.getAllByRole('button').filter(btn => btn.querySelector('.lucide-trash2'));
    fireEvent.click(deleteButtons[0]);
    
    expect(window.confirm).toHaveBeenCalled();
    expect(deletePromotion).toHaveBeenCalledWith('SAVE10');
  });
});
