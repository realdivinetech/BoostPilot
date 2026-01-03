import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import MiniAppContent from './MiniAppContent';
import React from 'react';

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('MiniAppContent Interactions', () => {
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
    return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockImplementation(defaultMockImplementation);
  });

  it('opens order modal when a service is clicked', async () => {
    render(<MiniAppContent />);
    
    console.log('Waiting for Available Funds...');
    await screen.findByText(/Available Funds/i);
    console.log('Available Funds found');

    console.log('Finding services tab...');
    const servicesTab = await screen.findByRole('button', { name: /services/i });
    console.log('Services tab found, clicking...');
    fireEvent.click(servicesTab);
    
    console.log('Waiting for Instagram Followers...');
    const serviceCard = await screen.findByText('Instagram Followers', {}, { timeout: 15000 });
    console.log('Instagram Followers found, clicking...');
    fireEvent.click(serviceCard);
    
    console.log('Waiting for Min Order...');
    await waitFor(() => {
      expect(screen.getByText('Min Order')).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/e.g. 10/)).toBeInTheDocument();
    }, { timeout: 10000 });
    console.log('Order modal verified');
  }, 30000); // Increase test timeout to 30s
});
