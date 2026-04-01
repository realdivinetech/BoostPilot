import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import MiniAppContent from '../components/MiniAppContent';
import React from 'react';

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('MiniAppContent - Search', () => {
  const defaultMockImplementation = (url: string) => {
    if (url.includes('/api/miniapp/init')) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          user: { id: '1', telegram_id: 123, username: 'test', balance: 100, currency: 'USD' },
          services: [
            { id: 1, name: 'Instagram Followers', rate_per_1000_base: 10, min_qty: 10, max_qty: 100, platforms: { id: 1, name: 'Instagram' } },
            { id: 2, name: 'TikTok Likes', rate_per_1000_base: 5, min_qty: 10, max_qty: 100, platforms: { id: 2, name: 'TikTok' } }
          ],
          platforms: [{ id: 1, name: 'Instagram', icon: '📸' }, { id: 2, name: 'TikTok', icon: '🎵' }],
          categories: [{ id: 1, name: 'Followers', icon: '👤', platform_id: 1 }, { id: 2, name: 'Likes', icon: '❤️', platform_id: 2 }],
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

  it('filters services by search query', async () => {
    mockFetch.mockImplementation((url) => {
      if (url.includes('/api/miniapp/services')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([
            { id: 1, name: 'Instagram Followers', rate_per_1000_base: 10, min_qty: 10, max_qty: 100, platforms: { name: 'Instagram' } },
            { id: 2, name: 'TikTok Likes', rate_per_1000_base: 5, min_qty: 10, max_qty: 100, platforms: { name: 'TikTok' } }
          ]),
        });
      }
      return defaultMockImplementation(url);
    });

    render(<MiniAppContent />);
    
    const servicesButtons = await screen.findAllByRole('button', { name: /services/i });
    const servicesTab = servicesButtons.find(button => button.textContent?.trim() === 'Services');
    expect(servicesTab).toBeDefined();
    fireEvent.click(servicesTab!);

    const searchInput = screen.getByPlaceholderText(/search/i);
    fireEvent.change(searchInput, { target: { value: 'TikTok' } });

    await waitFor(() => {
      expect(screen.getByText('TikTok Likes')).toBeInTheDocument();
      expect(screen.queryByText('Instagram Followers')).not.toBeInTheDocument();
    }, { timeout: 5000 });
  });
});
