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

async function auditOrders() {
  console.log('Auditing orders for 0-amount transactions...');

  // Get orders where charge_usd > 0
  const { data: orders, error: ordersError } = await supabase
    .from('orders')
    .select('id, user_id, charge_usd, charge, currency, created_at, status')
    .gt('charge_usd', 0);

  if (ordersError) {
    console.error('Error fetching orders:', ordersError);
    return;
  }

  console.log(`Found ${orders.length} orders with charge_usd > 0`);

  let problematicOrders = [];

  for (const order of orders) {
    // Check for corresponding transaction
    const { data: transactions, error: txError } = await supabase
      .from('transactions')
      .select('id, amount, status, type')
      .eq('reference', order.id);

    if (txError) {
      console.error(`Error fetching transactions for order ${order.id}:`, txError);
      continue;
    }

    if (transactions.length === 0) {
      console.log(`Order ${order.id} has no transaction!`);
      problematicOrders.push({ order, reason: 'No transaction' });
    } else {
      const zeroAmountTx = transactions.find(tx => Number(tx.amount) === 0);
      if (zeroAmountTx) {
        console.log(`Order ${order.id} has a 0-amount transaction (ID: ${zeroAmountTx.id})`);
        problematicOrders.push({ order, transaction: zeroAmountTx, reason: '0-amount transaction' });
      }
    }
  }

  if (problematicOrders.length > 0) {
    console.log('\n--- Problematic Orders Summary ---');
    problematicOrders.forEach(p => {
      console.log(`Order ID: ${p.order.id}`);
      console.log(`  User ID: ${p.order.user_id}`);
      console.log(`  Charge USD: ${p.order.charge_usd}`);
      console.log(`  Charge (Local): ${p.order.charge} ${p.order.currency}`);
      console.log(`  Status: ${p.order.status}`);
      console.log(`  Reason: ${p.reason}`);
      if (p.transaction) {
        console.log(`  Transaction ID: ${p.transaction.id}`);
      }
      console.log('----------------------------------');
    });
  } else {
    console.log('No problematic orders found.');
  }
}

auditOrders();
