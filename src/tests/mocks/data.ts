/**
 * Centralized mock data for testing
 */

export const mockUser = {
  id: 'user-123',
  telegram_id: 12345678,
  username: 'testuser',
  balance: 100.50,
  currency: 'USD',
  loyalty_tier: 'Bronze',
  completed_order_count: 5,
  total_spent_usd: 50.25
};

export const mockOrders = [
  {
    id: 'order-1',
    user_id: 'user-123',
    service_id: 1,
    status: 'completed',
    charge: 10.00,
    currency: 'USD',
    quantity: 1000,
    link: 'https://example.com/1',
    created_at: new Date().toISOString()
  },
  {
    id: 'order-2',
    user_id: 'user-123',
    service_id: 2,
    status: 'partial',
    charge: 5.00,
    currency: 'USD',
    quantity: 500,
    link: 'https://example.com/2',
    created_at: new Date().toISOString()
  },
  {
    id: 'order-3',
    user_id: 'user-123',
    service_id: 1,
    status: 'refunded',
    charge: 0,
    currency: 'USD',
    quantity: 1000,
    link: 'https://example.com/3',
    created_at: new Date().toISOString()
  }
];

export const mockServices = [
  {
    id: 1,
    name: 'Instagram Followers',
    rate_per_1000_base: 1.5,
    min_qty: 100,
    max_qty: 10000,
    category_id: 1,
    platform_id: 1,
    markup_pct: 10,
    health_status: 'Good'
  }
];

export const mockPlatforms = [
  { id: 1, name: 'Instagram', icon_name: 'instagram' }
];

export const mockCategories = [
  { id: 1, name: 'Followers', platform_id: 1 }
];
