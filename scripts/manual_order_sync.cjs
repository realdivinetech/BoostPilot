
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://slhabalxiecobkzbkiqd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaGFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzAwNDkzMSwiZXhwIjoyMDgyNTgwOTMxfQ.HzfZ0uYvxbw7SxQAH9htLcrUEXbA3pNI-zEi3BpkuAA'
);

async function manuallySyncOrder() {
  const orderId = 'd19c5aeb-5079-4772-ade3-7109dd306b5f';
  const newStatus = 'completed';
  const remains = 0;
  const startCount = 1770;
  const refundAmount = 0;
  const refundReason = 'Manual sync: Completed';

  console.log(`Manually syncing order ${orderId} to status ${newStatus}...`);

  const { data, error } = await supabase.rpc('sync_order_status', {
    p_order_id: orderId,
    p_new_status: 'completed', // Use string literal
    p_remains: 0,
    p_start_count: 1770,
    p_refund_amount: 0,
    p_refund_reason: 'Manual sync: Completed',
    p_cost: 0.0008 // Use the actual cost from provider
  });

  if (error) {
    console.error('RPC Error:', error);
  } else {
    console.log('Successfully updated order status to completed.');
  }
}

manuallySyncOrder();
