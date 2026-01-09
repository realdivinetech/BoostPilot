const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://slhabalxiecobkzbkiqd.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaGFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzAwNDkzMSwiZXhwIjoyMDgyNTgwOTMxfQ.HzfZ0uYvxbw7SxQAH9htLcrUEXbA3pNI-zEi3BpkuAA'
);

async function checkTrigger() {
  console.log('Checking for trigger trigger_order_status_change_notify...');
  
  // We can't directly query information_schema.triggers via the API usually, 
  // but we can try to run a simple RPC if available, or check if we can 
  // insert a test record and see if a notification is created.
  
  // Let's try to fetch a notification for a recently updated order.
  const { data: notifications, error } = await supabase
    .from('notifications')
    .select('id, created_at')
    .order('created_at', { ascending: false })
    .limit(5);

  if (error) {
    console.error('Error fetching notifications:', error);
    return;
  }

  console.log('Recent notifications:', notifications);
  
  if (notifications && notifications.length > 0) {
    console.log('Trigger seems to be working if these are recent order_status notifications.');
  } else {
    console.log('No recent notifications found. Trigger might not be active or no orders updated recently.');
  }
}

checkTrigger();
