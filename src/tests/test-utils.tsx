import React, { ReactElement } from 'react';
import { render, RenderOptions } from '@testing-library/react';
import { vi } from 'vitest';

vi.mock('next/navigation', async () => {
  const mod = await import('./__mocks__/next-navigation');
  return mod;
});

// Add any providers here (Theme, Auth, etc.)
const AllTheProviders = ({ children }: { children: React.ReactNode }) => {
  return (
    <>
      {children}
    </>
  );
};

const customRender = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
) => render(ui, { wrapper: AllTheProviders, ...options });

// Re-export everything
export * from '@testing-library/react';

// Override render method
export { customRender as render };

/**
 * Helper to mock API responses globally for a test
 */
export const setupApiMocks = (overrides: Record<string, any> = {}) => {
  const mockFetch = vi.fn((url: string) => {
    // Determine which endpoint is being called
    if (url.includes('/api/miniapp/init')) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          user: overrides.user || require('./mocks/data').mockUser,
          orders: overrides.orders || require('./mocks/data').mockOrders,
          services: overrides.services || require('./mocks/data').mockServices,
          platforms: overrides.platforms || require('./mocks/data').mockPlatforms,
          categories: overrides.categories || require('./mocks/data').mockCategories,
          announcements: [],
          promos: [],
          favorites: []
        })
      });
    }

    // Default response
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve(overrides.default || {})
    });
  });

  global.fetch = mockFetch as any;
  return mockFetch;
};
