import { getAdminContext, canAccess } from '@/lib/auth';
import Link from 'next/link';
import OrdersClient from '@/features/orders/components/orders-client';

export const dynamic = 'force-dynamic';

export default async function OrdersPage() {
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'orders')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <Link className="underline" href="/login">sign in</Link> as an admin.</p>
      </div>
    );
  }
  
  // Bounded fetch: this page previously pulled every order on every load, which
  // grows without limit. Newest-first, so the window is always the most relevant.
  const ORDERS_FETCH_LIMIT = 2000;

  let { data: orders, error: ordersError } = await adminSupabase
    .from('orders')
    .select('*, users(username, currency, telegram_id), services(name, providers(name))')
    .order('created_at', { ascending: false })
    .limit(ORDERS_FETCH_LIMIT);

  if (ordersError || !orders || orders.length === 0) {
    if (ordersError) console.error('Database error fetching orders:', ordersError);
    orders = [];
  }

  const ordersTruncated = orders.length >= ORDERS_FETCH_LIMIT;

  let { data: fxRates, error: fxError } = await adminSupabase
    .from('fx_rates')
    .select('target_currency, rate');

  if (fxError || !fxRates || fxRates.length === 0) {
    if (fxError) console.error('Error fetching FX rates:', fxError);
    fxRates = [];
  }

  return <OrdersClient initialOrders={orders || []} fxRates={fxRates || []} role={role ?? undefined} truncated={ordersTruncated} />;
}
