import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ServicesClient from '../components/services-client';
import React from 'react';
import { CurrencyProvider } from '@/features/admin/context/CurrencyContext';

// Mock server actions
vi.mock('@/features/services/actions', () => ({
  createService: vi.fn(),
  updateService: vi.fn(),
  deleteService: vi.fn(),
  resetServiceHealth: vi.fn(),
  bulkServicesAction: vi.fn(() => Promise.resolve({ success: true, count: 1 })),
}));

vi.mock('@/features/platforms/actions', () => ({
  createPlatform: vi.fn(),
  updatePlatform: vi.fn(),
  deletePlatform: vi.fn(),
  bulkPlatformsAction: vi.fn(() => Promise.resolve({ success: true, count: 1 })),
}));

vi.mock('@/features/categories/actions', () => ({
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
  bulkCategoriesAction: vi.fn(() => Promise.resolve({ success: true, count: 1 })),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: vi.fn(() => ({
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => Promise.resolve({ data: [], error: null })),
      })),
    })),
  })),
}));

const mockInitialServices = [
  {
    id: 1,
    name: 'Service 1',
    category: 'Cat 1',
    rate_per_1000_base: 1.0,
    min_qty: 10,
    max_qty: 1000,
    is_active: true,
    platform_id: 1,
    category_id: 1,
    sort_order: 1,
    icon: '🔥',
    provider_id: 1,
    provider_service_id: '101',
    markup_pct: 10,
    eta_hint: '1-2 hours',
    delivery_time: '2 hours'
  }
];

const mockPlatforms = [{ id: 1, name: 'Platform 1', markup_pct: 10, is_active: true, sort_order: 1, icon: '🌐' }];
const mockCategories = [{ id: 1, platform_id: 1, name: 'Cat 1', markup_pct: 5, is_active: true, sort_order: 1, icon: '📂', default_sort: 'default' }];
const mockProviders = [{ id: 1, name: 'Provider 1', markup_pct: 0 }];

describe('ServicesClient', () => {
  const renderWithProvider = (ui: React.ReactElement) => {
    return render(
      <CurrencyProvider>
        {ui}
      </CurrencyProvider>
    );
  };

  it('renders correctly and shows services', () => {
    renderWithProvider(
      <ServicesClient 
        initialServices={mockInitialServices} 
        providers={mockProviders} 
        platforms={mockPlatforms} 
        categories={mockCategories} 
      />
    );
    
    expect(screen.getByText('Service 1')).toBeInTheDocument();
    expect(screen.getByText('🔥')).toBeInTheDocument();
    expect(screen.getByText('#1')).toBeInTheDocument();
  });

  it('opens add service modal', () => {
    renderWithProvider(
      <ServicesClient 
        initialServices={mockInitialServices} 
        providers={mockProviders} 
        platforms={mockPlatforms} 
        categories={mockCategories} 
      />
    );
    
    const addButton = screen.getByText('Add Service');
    fireEvent.click(addButton);
    
    expect(screen.getByText('Configure your new service')).toBeInTheDocument();
  });

  it('opens edit service modal', () => {
    renderWithProvider(
      <ServicesClient 
        initialServices={mockInitialServices} 
        providers={mockProviders} 
        platforms={mockPlatforms} 
        categories={mockCategories} 
      />
    );
    
    const editButtons = screen.getAllByRole('button').filter(btn => btn.querySelector('.lucide-pencil'));
    fireEvent.click(editButtons[0]);
    
    expect(screen.getByText('Edit Service')).toBeInTheDocument();
    // In edit mode, it should have the service name in the input
    expect(screen.getByDisplayValue('Service 1')).toBeInTheDocument();
  });

  it('calls deleteService when delete button is clicked', async () => {
    const { deleteService } = await import('@/features/services/actions');
    
    renderWithProvider(
      <ServicesClient 
        initialServices={mockInitialServices} 
        providers={mockProviders} 
        platforms={mockPlatforms} 
        categories={mockCategories} 
      />
    );
    
    const deleteButtons = screen.getAllByRole('button').filter(btn => btn.querySelector('.lucide-trash2'));
    fireEvent.click(deleteButtons[0]);
    expect(deleteService).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Confirm delete Service 1/ }));
    expect(deleteService).toHaveBeenCalledWith(1);
  });

  it('calls bulkServicesAction when a bulk action is clicked', async () => {
    const { bulkServicesAction } = await import('@/features/services/actions');
    vi.mocked(bulkServicesAction).mockClear();

    renderWithProvider(
      <ServicesClient 
        initialServices={mockInitialServices} 
        providers={mockProviders} 
        platforms={mockPlatforms} 
        categories={mockCategories} 
      />
    );

    fireEvent.click(screen.getByLabelText('Select all services'));

    const enableButton = await screen.findByRole('button', { name: /Enable 1 selected services/ });
    fireEvent.click(enableButton);

    expect(bulkServicesAction).toHaveBeenCalledWith([1], 'enable');
  });

  it('calls bulkPlatformsAction when a bulk action is clicked on the Platforms tab', async () => {
    const { bulkPlatformsAction } = await import('@/features/platforms/actions');
    vi.mocked(bulkPlatformsAction).mockClear();

    renderWithProvider(
      <ServicesClient 
        initialServices={mockInitialServices} 
        providers={mockProviders} 
        platforms={mockPlatforms} 
        categories={mockCategories} 
      />
    );

    fireEvent.click(screen.getByText('Platforms'));
    fireEvent.click(await screen.findByLabelText('Select all platforms'));

    const disableButton = await screen.findByRole('button', { name: /Disable 1 selected platforms/ });
    fireEvent.click(disableButton);

    expect(bulkPlatformsAction).toHaveBeenCalledWith([1], 'disable');
  });

  it('calls bulkCategoriesAction when a bulk action is clicked on the Categories tab', async () => {
    const { bulkCategoriesAction } = await import('@/features/categories/actions');
    vi.mocked(bulkCategoriesAction).mockClear();

    renderWithProvider(
      <ServicesClient 
        initialServices={mockInitialServices} 
        providers={mockProviders} 
        platforms={mockPlatforms} 
        categories={mockCategories} 
      />
    );

    fireEvent.click(screen.getByText('Categories'));
    fireEvent.click(await screen.findByLabelText('Select all categories'));

    const enableButton = await screen.findByRole('button', { name: /Enable 1 selected categories/ });
    fireEvent.click(enableButton);

    expect(bulkCategoriesAction).toHaveBeenCalledWith([1], 'enable');
  });

  it('switches between tabs and shows correct content', () => {
    renderWithProvider(
      <ServicesClient 
        initialServices={mockInitialServices} 
        providers={mockProviders} 
        platforms={mockPlatforms} 
        categories={mockCategories} 
      />
    );
    
    // Services tab is default
    expect(screen.getByText('Service 1')).toBeInTheDocument();

    // Switch to Platforms
    const platformsTab = screen.getByText('Platforms');
    fireEvent.click(platformsTab);
    expect(screen.getByText('Platform 1')).toBeInTheDocument();
    expect(screen.getByText('🌐')).toBeInTheDocument();

    // Switch to Categories
    const categoriesTab = screen.getByText('Categories');
    fireEvent.click(categoriesTab);
    expect(screen.getByText('Cat 1')).toBeInTheDocument();
    expect(screen.getByText('📂')).toBeInTheDocument();
  });
});
