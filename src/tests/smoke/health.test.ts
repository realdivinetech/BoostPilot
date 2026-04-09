import { describe, it, expect, vi } from 'vitest';

/**
 * Smoke tests to verify core application configuration and API health
 */
describe('Application Smoke Tests', () => {
  
  it('should have required environment variables defined in client config', () => {
    // These should be available in the environment during build/test
    expect(process.env.NEXT_PUBLIC_SUPABASE_URL).toBeDefined();
    expect(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY).toBeDefined();
  });

  it('should be able to initialize the Supabase client', async () => {
    const { createClient } = await import('@/lib/supabase/client');
    const supabase = await createClient();
    expect(supabase).toBeDefined();
    expect(typeof supabase.from).toBe('function');
  });

  it('should have a working Telegram SDK mock in test environment', async () => {
    const { default: WebApp } = await import('@twa-dev/sdk');
    expect(WebApp.initData).toBe('test-init-data');
    expect(WebApp.HapticFeedback).toBeDefined();
  });

  it('should have essential API routes reachable', async () => {
    // This tests if the route handlers can at least be imported without crashing
    const initRoute = await import('@/app/api/miniapp/init/route');
    const orderRoute = await import('@/app/api/miniapp/orders/route');
    
    expect(initRoute.GET).toBeDefined();
    expect(orderRoute.POST).toBeDefined();
  });
});
