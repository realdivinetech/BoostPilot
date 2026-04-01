import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import MiniAppContent from '../components/MiniAppContent';
import React from 'react';

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('MiniAppContent Rendering', () => {
  const defaultMockImplementation = (url: string) => {
    if (url.includes('/api/miniapp/init')) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          user: { id: '1', telegram_id: 123, username: 'test', balance: 100, currency: 'USD' },
          services: [
            { id: 1, name: 'Instagram Followers', category: 'Instagram', rate_per_1000_base: 1.5, min_qty: 10, max_qty: 10000, platforms: { id: 1, name: 'Instagram', icon: '📸' }, categories: { id: 1, name: 'Instagram Followers', icon: '👤' } }
          ],
          platforms: [{ id: 1, name: 'Instagram', icon: '📸', sort_order: 1 }],
          categories: [{ id: 1, name: 'Followers', icon: '👥', sort_order: 1, platform_id: 1 }],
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
    return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockImplementation(defaultMockImplementation);
  });

  it('renders correctly and shows platforms', async () => {
    render(<MiniAppContent />);
    
    // Wait for initial load
    await screen.findByText(/System Active/i);

    // Switch to services tab
    const servicesButtons = await screen.findAllByRole('button', { name: /services/i });
    const servicesTab = servicesButtons.find(button => button.textContent?.trim() === 'Services');
    expect(servicesTab).toBeDefined();
    fireEvent.click(servicesTab!);

    // Wait for services to load and platform grid to appear
    await waitFor(() => {
      expect(screen.getByText('All')).toBeInTheDocument();
      expect(screen.getByText('Instagram')).toBeInTheDocument();
    });
  });
});
