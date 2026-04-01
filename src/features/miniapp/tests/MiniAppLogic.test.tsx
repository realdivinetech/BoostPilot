import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import MiniAppContent from '../components/MiniAppContent';
import React from 'react';

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('MiniAppContent Logic', () => {
  const defaultMockImplementation = (url: string) => {
    if (url.includes('/api/miniapp/init')) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          user: { id: '1', telegram_id: 123, username: 'test', balance: 100, currency: 'USD' },
          services: [
            { id: 1, name: 'Test Service', rate_per_1000_base: 10, min_qty: 10, max_qty: 100, markup_pct: 10, platforms: { id: 1, name: 'Test Platform' } }
          ],
          platforms: [{ id: 1, name: 'Test Platform', icon: '🔧', sort_order: 1 }],
          categories: [{ id: 1, name: 'Test Platform', icon: '🛠️', sort_order: 1, platform_id: 1 }],
          orders: [],
          announcements: [],
          promos: [],
          favorites: []
        })
      });
    }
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
    await screen.findByText(/System Active/i);

    const servicesButtons = await screen.findAllByRole('button', { name: /services/i });
    const servicesTab = servicesButtons.find(button => button.textContent?.trim() === 'Services');
    expect(servicesTab).toBeDefined();
    fireEvent.click(servicesTab!);

    // Price should be 10 * 1.1 = 11.00
    await waitFor(() => {
      expect(screen.getByText(/USD 11\.00/)).toBeInTheDocument();
    }, { timeout: 15000 });
  });
});
