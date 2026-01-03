import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ServicesClient from './services-client';
import React from 'react';

// Mock server actions
vi.mock('@/features/services/actions', () => ({
  createService: vi.fn(),
  updateService: vi.fn(),
  deleteService: vi.fn(),
}));

vi.mock('@/features/platforms/actions', () => ({
  createPlatform: vi.fn(),
  updatePlatform: vi.fn(),
  deletePlatform: vi.fn(),
}));

vi.mock('@/features/categories/actions', () => ({
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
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
    icon: '🔥'
  }
];

const mockPlatforms = [{ id: 1, name: 'Platform 1', markup_pct: 10, is_active: true, sort_order: 1, icon: '🌐' }];
const mockCategories = [{ id: 1, platform_id: 1, name: 'Cat 1', markup_pct: 5, is_active: true, sort_order: 1, icon: '📂', default_sort: 'default' }];
const mockProviders = [{ id: 1, name: 'Provider 1', markup_pct: 0 }];

describe('ServicesClient', () => {
  it('renders correctly and shows services', () => {
    render(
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
    render(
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

  it('switches between tabs', () => {
    render(
      <ServicesClient 
        initialServices={mockInitialServices} 
        providers={mockProviders} 
        platforms={mockPlatforms} 
        categories={mockCategories} 
      />
    );
    
    const platformsTab = screen.getByText('Platforms');
    fireEvent.click(platformsTab);
    
    expect(screen.getByText('Platform 1')).toBeInTheDocument();
    expect(screen.getByText('🌐')).toBeInTheDocument();
  });
});
