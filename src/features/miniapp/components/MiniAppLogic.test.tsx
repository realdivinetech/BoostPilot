import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import MiniAppContent from './MiniAppContent';
import React from 'react';

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('MiniAppContent Logic', () => {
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
        json: () => Promise.resolve([]),
      });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockImplementation(defaultMockImplementation);
  });

  it('calculates effective markup correctly', async () => {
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
              categories: { id: 1, name: 'Instagram Followers' }
            }
          ]),
        });
      }
      return defaultMockImplementation(url);
    });

    render(<MiniAppContent />);
    
    const servicesTab = await screen.findByRole('button', { name: /services/i });
    fireEvent.click(servicesTab);

    await waitFor(() => {
      expect(screen.getByText('📸')).toBeInTheDocument();
    }, { timeout: 5000 });
  });
});
