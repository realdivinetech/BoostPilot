import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import MiniAppContent from './MiniAppContent';
import React from 'react';

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('MiniAppContent', () => {
  const defaultMockImplementation = (url: string) => {
    if (url.includes('/api/miniapp/user/favorites')) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    }
    if (url.includes('/api/miniapp/user')) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ id: '1', telegram_id: 123, username: 'test', balance: 100, currency: 'USD' }),
      });
    }
    if (url.includes('/api/miniapp/services')) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve([
          {
            id: 1,
            name: 'Instagram Followers',
            category: 'Instagram',
            rate_per_1000_base: 1.5,
            min_qty: 10,
            max_qty: 10000,
            platforms: { id: 1, name: 'Instagram', icon: '📸' },
            categories: { id: 1, name: 'Instagram Followers', icon: '👤' }
          }
        ]),
      });
    }
    if (url.includes('/api/miniapp/platforms')) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve([{ id: 1, name: 'Instagram', icon: '📸', sort_order: 1 }]),
      });
    }
    if (url.includes('/api/miniapp/categories')) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve([{ id: 1, name: 'Followers', icon: '👥', sort_order: 1, platform_id: 1 }]),
      });
    }
    if (url.includes('/api/miniapp/fx-rates')) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    }
    if (url.includes('/api/miniapp/announcements')) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    }
    if (url.includes('/api/miniapp/promos')) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockImplementation(defaultMockImplementation);
  });

  it('renders correctly and shows platforms', async () => {
    render(<MiniAppContent />);
    
    // Wait for initial load
    await screen.findByText(/Available Funds/i);

    // Switch to services tab
    const servicesTab = await screen.findByRole('button', { name: /services/i });
    fireEvent.click(servicesTab);

    // Wait for services to load and platform grid to appear
    await waitFor(() => {
      expect(screen.getByText('All')).toBeInTheDocument();
      expect(screen.getByText('Instagram')).toBeInTheDocument();
    });
  });

  it('calculates effective markup correctly', async () => {
    // This tests the getEffectiveMarkup logic within the component
    // Since it's a private function, we test its effect on the rendered price
    mockFetch.mockImplementation((url) => {
      if (url.includes('/api/miniapp/services')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([
            {
              id: 1,
              name: 'Test Service',
              rate_per_1000_base: 10,
              min_qty: 10,
              max_qty: 100,
              markup_pct: 10, // 10% markup
              platforms: { id: 1, name: 'Test Platform' }
            }
          ]),
        });
      }
      return defaultMockImplementation(url);
    });

    render(<MiniAppContent />);
    
    // Switch to services tab to ensure it's rendered
    const servicesTab = await screen.findByRole('button', { name: /services/i });
    fireEvent.click(servicesTab);

    // Price should be 10 * 1.1 = 11.00
    await waitFor(() => {
      expect(screen.getByText(/USD 11\.00/)).toBeInTheDocument();
    }, { timeout: 5000 });
  });

  it('handles icon inheritance correctly', async () => {
    mockFetch.mockImplementation((url) => {
      if (url.includes('/api/miniapp/services')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([
            {
              id: 1,
              name: 'Inherited Icon Service',
              rate_per_1000_base: 1,
              min_qty: 1,
              max_qty: 10,
              platforms: { id: 1, name: 'Instagram', icon: '📸' },
              categories: { id: 1, name: 'Instagram Followers' } // No icon here
            }
          ]),
        });
      }
      return defaultMockImplementation(url);
    });

    render(<MiniAppContent />);
    
    // Switch to services tab
    const servicesTab = await screen.findByRole('button', { name: /services/i });
    fireEvent.click(servicesTab);

    // Should show platform icon '📸' because category and service have no icons
    await waitFor(() => {
      expect(screen.getByText('📸')).toBeInTheDocument();
    }, { timeout: 5000 });
  });

  it('opens order modal when a service is clicked', async () => {
    render(<MiniAppContent />);
    
    // Wait for initial load
    await screen.findByText(/Available Funds/i);

    // Switch to services tab
    const servicesTab = await screen.findByRole('button', { name: /services/i });
    fireEvent.click(servicesTab);
    
    // Wait for services to be rendered
    const serviceCard = await screen.findByText('Instagram Followers', {}, { timeout: 10000 });
    fireEvent.click(serviceCard);
    
    // Check if modal opened
    await waitFor(() => {
      expect(screen.getByText('Min Order')).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/e.g. 10/)).toBeInTheDocument();
    }, { timeout: 5000 });
  });});
