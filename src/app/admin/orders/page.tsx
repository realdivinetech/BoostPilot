import { createClient } from '@/lib/supabase/server';
import { getAdminContext, canAccess } from '@/lib/auth';
import OrdersClient from '@/features/orders/components/orders-client';

export const dynamic = 'force-dynamic';

export default async function OrdersPage() {
  try {
    const supabase = createClient();
    const { user, role } = await getAdminContext();
    if (!user || !canAccess(role, 'orders')) {
      return (
        <div className="container mx-auto py-10">
          <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
          <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
        </div>
      );
    }
    
    const { data: orders, error } = await supabase
      .from('orders')
      .select('*, users(username, currency), service:services(name)')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Database error fetching orders:', error);
      throw error;
    }

    const { data: fxRates } = await supabase
      .from('fx_rates')
      .select('target_currency, rate');

    return <OrdersClient initialOrders={orders || []} fxRates={fxRates || []} />;
  } catch (error) {
    console.error('Failed to render OrdersPage:', error);
    return (
      <div className="container mx-auto py-10">
        <div className="bg-destructive/10 border border-destructive/20 p-6 rounded-2xl text-center">
          <h1 className="text-xl font-black text-destructive uppercase tracking-tight mb-2">Error Loading Orders</h1>
          <p className="text-sm text-muted-foreground mb-4">Something went wrong while loading the orders. Please try refreshing the page.</p>
          <a 
            href="/admin/orders"
            className="inline-block px-4 py-2 bg-destructive text-white rounded-xl text-xs font-black uppercase tracking-widest"
          >
            Retry
          </a>
        </div>
      </div>
    );
  }
}
