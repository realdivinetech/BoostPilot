import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import MiniAppContent from '../components/MiniAppContent';
import React from 'react';

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('MiniAppContent - Icons', () => {
  const defaultMockImplementation = (url: string) => {
    if (url.includes('/api/miniapp/init')) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          user: { id: '1', telegram_id: 123, username: 'test', balance: 100, currency: 'USD' },
          services: [
            { id: 1, name: 'Inherited Icon Service', rate_per_1000_base: 1, min_qty: 1, max_qty: 10, platforms: { id: 1, name: 'Instagram', icon: '📸' }, categories: { id: 1, name: 'Instagram Followers' } }
          ],
          platforms: [{ id: 1, name: 'Instagram', icon: '📸', sort_order: 1 }],
          categories: [{ id: 1, name: 'Instagram Followers', platform_id: 1 }],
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
    await screen.findByText(/System Active/i);

    const servicesButtons = await screen.findAllByRole('button', { name: /services/i });
    const servicesTab = servicesButtons.find(button => button.textContent?.trim() === 'Services');
    expect(servicesTab).toBeDefined();
    fireEvent.click(servicesTab!);

    await waitFor(() => {
      const serviceRow = screen.getAllByRole('button', { name: /Inherited Icon Service/ })[0];
      expect(serviceRow).toHaveTextContent('📸');
    }, { timeout: 20000 });
  }, 30000);
});
