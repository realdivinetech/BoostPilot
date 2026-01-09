const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://slhabalxiecobkzbkiqd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaGFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzAwNDkzMSwiZXhwIjoyMDgyNTgwOTMxfQ.HzfZ0uYvxbw7SxQAH9htLcrUEXbA3pNI-zEi3BpkuAA'
);

async function queueMissingNotification() {
  const orderId = 'd19c5aeb-5079-4772-ade3-7109dd306b5f';
  console.log(`Queueing missing notification for order ${orderId}...`);

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select(`
      *,
      services (
        name
      )
    `)
    .eq('id', orderId)
    .single();

  if (orderError || !order) {
    console.error('Error fetching order:', orderError);
    return;
  }

  const { data, error } = await supabase.from('notifications').insert({
    user_id: order.user_id,
    type: 'order_status',
    payload: {
      order_id: order.id,
      status: order.status,
      service_name: order.services?.name || 'Service',
      quantity: order.quantity,
      charge: order.charge,
      currency: order.currency || 'USD'
    },
    status: 'queued'
  });

  if (error) {
    console.error('Error queueing notification:', error);
  } else {
    console.log('Successfully queued notification. It will be sent during the next sync_orders run.');
  }
}

queueMissingNotification();
