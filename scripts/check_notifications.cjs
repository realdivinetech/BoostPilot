
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://slhabalxiecobkzbkiqd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaGFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzAwNDkzMSwiZXhwIjoyMDgyNTgwOTMxfQ.HzfZ0uYvxbw7SxQAH9htLcrUEXbA3pNI-zEi3BpkuAA'
);

async function checkMissingNotifications() {
  console.log('Checking for completed orders without notifications...');
  
  const { data: orders, error: orderError } = await supabase
    .from('orders')
    .select('id, status, user_id')
    .eq('status', 'completed')
    .limit(50);

  if (orderError) {
    console.error('Error fetching orders:', orderError);
    return;
  }

  console.log(`Found ${orders.length} completed orders. checking notifications...`);

  for (const order of orders) {
    const { data: notifications, error: notifError } = await supabase
      .from('notifications')
      .select('id')
      .eq('user_id', order.user_id)
      .contains('payload', { order_id: order.id });

    if (notifError) {
      console.error(`Error checking notifications for order ${order.id}:`, notifError);
      continue;
    }

    if (!notifications || notifications.length === 0) {
      console.log(`Order ${order.id} is COMPLETED but has NO notification record.`);
    } else {
      console.log(`Order ${order.id} has notification record.`);
    }
  }
}

checkMissingNotifications();
