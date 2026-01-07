import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminContext, canAccess } from '@/lib/auth';
import OrdersClient from '@/features/orders/components/orders-client';

export const dynamic = 'force-dynamic';

export default async function OrdersPage() {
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
  
  const creatorId = 7082006016;

  // First, let's try a simpler query to see if it's the relationships causing issues
  let { data: orders, error: ordersError } = await supabase
    .from('orders')
    .select('*, users!inner(username, currency, telegram_id), services(name)')
    .neq('users.telegram_id', creatorId)
    .order('created_at', { ascending: false });

  if (ordersError) {
    console.error('Database error fetching orders with relationships:', ordersError);
    
    if (role === 'owner') {
      const adminClient = createAdminClient();
      const { data: adminOrders, error: adminError } = await adminClient
        .from('orders')
        .select('*, users!inner(username, currency, telegram_id), services(name)')
        .neq('users.telegram_id', creatorId)
        .order('created_at', { ascending: false });
      
      if (!adminError) {
        orders = adminOrders;
        ordersError = null;
      } else {
        console.error('Admin client also failed to fetch orders:', adminError);
        // Fallback to even simpler query if relationships fail
        const { data: simpleOrders, error: simpleError } = await supabase
          .from('orders')
          .select('*, users!inner(telegram_id)')
          .neq('users.telegram_id', creatorId)
          .order('created_at', { ascending: false });
          
        if (simpleError) {
          console.error('Database error fetching simple orders:', simpleError);
        } else {
          orders = simpleOrders;
        }
      }
    } else {
      // Fallback for non-owner if relationship query fails
      const { data: simpleOrders, error: simpleError } = await supabase
        .from('orders')
        .select('*, users!inner(telegram_id)')
        .neq('users.telegram_id', creatorId)
        .order('created_at', { ascending: false });
        
      if (!simpleError) {
        orders = simpleOrders;
      }
    }
  }

  let { data: fxRates, error: fxError } = await supabase
    .from('fx_rates')
    .select('target_currency, rate');

  if (fxError && role === 'owner') {
    const { data: adminFx } = await createAdminClient()
      .from('fx_rates')
      .select('target_currency, rate');
    fxRates = adminFx;
  }

  return <OrdersClient initialOrders={orders || []} fxRates={fxRates || []} />;
}
