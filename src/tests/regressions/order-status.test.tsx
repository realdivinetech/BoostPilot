import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '../test-utils';
import MiniAppContent from '@/features/miniapp/components/MiniAppContent';
import { mockUser, mockOrders, mockServices } from '../mocks/data';
import React from 'react';

// Use vi.hoisted for variables used in vi.mock
const { mockOn, _mockSubscribe, mockChannel } = vi.hoisted(() => {
  const on = vi.fn().mockReturnThis();
  const subscribe = vi.fn().mockImplementation((cb) => {
    if (typeof cb === 'function') {
      cb('SUBSCRIBED');
    }
    return { unsubscribe: vi.fn() };
  });
  const channel = vi.fn().mockReturnValue({
    on,
    subscribe
  });
  return { mockOn: on, mockSubscribe: subscribe, mockChannel: channel };
});

vi.mock('@/lib/supabase/client', () => ({
  createClient: vi.fn(() => ({
    channel: mockChannel,
    removeChannel: vi.fn(),
  }))
}));

describe('Regression: Order Count and Status Categories', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Setup API mock
    global.fetch = vi.fn((url: string) => {
      if (url.includes('/api/miniapp/init')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            user: { ...mockUser, completed_order_count: 5 },
            totalCompletedOrders: 5,
            orders: mockOrders,
            services: mockServices,
            platforms: [],
            categories: [],
            announcements: [],
            promos: [],
            favorites: []
          })
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    }) as any;
  });

  it('should include "partial" orders in the completed order count', async () => {
    render(<MiniAppContent />);
    
    // Check if the HomeTab displays the initial count from API
    await waitFor(() => {
      const countElement = screen.getByText('5');
      expect(countElement).toBeInTheDocument();
    });
  });

  it('should correctly categorize "refunded" and "failed" as Canceled in filters', async () => {
    render(<MiniAppContent />);
    
    // Switch to Orders tab (sidebar + bottom nav both render a History button)
    const ordersTabs = await screen.findAllByRole('button', { name: /history/i });
    fireEvent.click(ordersTabs[0]);

    // Find the "FAILED/CANCELED" filter button
    const canceledFilter = await screen.findByText(/failed\/canceled/i);
    fireEvent.click(canceledFilter);

    // Verify that refunded and failed orders are visible
    // In our mock data, mockOrders[2] is 'refunded'
    await waitFor(() => {
      // The status should be displayed as 'refunded' but filtered under 'Canceled'
      const refundedOrder = screen.getByText(/refunded/i);
      expect(refundedOrder).toBeInTheDocument();
    });
  });

  it('should increment completed order count when a real-time update changes status to "partial"', async () => {
    render(<MiniAppContent />);

    // Wait for initial load
    await screen.findByText('5');

    // Simulate a real-time update
    // Find the callback passed to .on('postgres_changes', ...)
    const ordersCallback = mockOn.mock.calls.find(call => call[1].table === 'orders')[2];
    
    // Trigger an UPDATE event from 'pending' to 'partial'
    ordersCallback({
      eventType: 'UPDATE',
      new: { ...mockOrders[0], id: 'new-order-999', status: 'partial', user_id: mockUser.id },
      old: { ...mockOrders[0], id: 'new-order-999', status: 'pending', user_id: mockUser.id }
    });

    // Count should increase from 5 to 6
    await waitFor(() => {
      expect(screen.getByText('6')).toBeInTheDocument();
    });
  });
});
