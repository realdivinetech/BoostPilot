import { createClient } from '@/utils/supabase/server';
import { getAdminContext, canAccess } from '@/utils/auth';
import OrdersClient from '@/components/orders-client';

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
  
  const { data: orders } = await supabase
    .from('orders')
    .select('*, users(username)')
    .order('created_at', { ascending: false });

  return (
    <div className="container mx-auto py-10">
      <OrdersClient initialOrders={orders || []} />
    </div>
  );
}
