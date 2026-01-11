const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Manually load .env.local
const envPath = path.join(__dirname, '.env.local');
if (fs.existsSync(envPath)) {
  const envConfig = fs.readFileSync(envPath, 'utf8');
  envConfig.split('\n').forEach(line => {
    const [key, value] = line.split('=');
    if (key && value) {
      process.env[key.trim()] = value.trim();
    }
  });
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing Supabase credentials in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function verifyOrders() {
  console.log('Verifying all orders and transactions...');

  const { data: orders, error: ordersError } = await supabase
    .from('orders')
    .select('id, charge_usd, charge, currency, created_at, status')
    .order('created_at', { ascending: false });

  if (ordersError) {
    console.error('Error fetching orders:', ordersError);
    return;
  }

  console.log(`Found ${orders.length} orders total.`);

  for (const order of orders) {
    const { data: transactions, error: txError } = await supabase
      .from('transactions')
      .select('id, amount, currency, type')
      .eq('reference', order.id);

    if (txError) {
      console.error(`Error fetching transactions for order ${order.id}:`, txError);
      continue;
    }

    const txInfo = transactions.length > 0 
      ? transactions.map(t => `${t.amount} ${t.currency} (${t.type})`).join(', ')
      : 'NO TRANSACTION';

    console.log(`Order ${order.id.substring(0, 8)} | Charge: ${order.charge_usd} USD | Tx: ${txInfo} | Status: ${order.status}`);
  }
}

verifyOrders();
