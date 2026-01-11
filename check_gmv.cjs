const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
async function check() {
  const { data, error } = await supabase
    .from('orders')
    .select('charge_usd, status, charge, currency')
    .not('status', 'in', '("cancelled","failed","refunded")');
  if (error) { console.error(error); return; }
  const total = data.reduce((sum, o) => sum + (Number(o.charge_usd) || 0), 0);
  console.log('Total GMV (USD):', total);
  console.log('Order Count:', data.length);
  const highOrders = data.filter(o => o.charge_usd > 100);
  if (highOrders.length > 0) {
    console.log('High value orders:', highOrders);
  }
}
check();
