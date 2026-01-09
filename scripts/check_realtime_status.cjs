const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Function to load env from .env.local
function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return {};
  const content = fs.readFileSync(envPath, 'utf8');
  const env = {};
  content.split('\n').forEach(line => {
    const [key, ...value] = line.split('=');
    if (key) env[key.trim()] = value.join('=').trim();
  });
  return env;
}

const env = loadEnv();
const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkStatus() {
  console.log('--- CHECKING PENDING TRANSACTIONS (Payments) ---');
  const { data: txs, error: txError } = await supabase
    .from('transactions')
    .select('id, status, type, reference, created_at')
    .eq('status', 'pending')
    .eq('type', 'add_fund');
  
  if (txError) console.error('Error fetching transactions:', txError);
  else {
    console.log(`Found ${txs.length} pending deposits.`);
    txs.forEach(t => console.log(`- ID: ${t.id} | Ref: ${t.reference} | Created: ${t.created_at}`));
  }

  console.log('\n--- CHECKING PENDING ORDERS (Service Providers) ---');
  const { data: orders, error: orderError } = await supabase
    .from('orders')
    .select('id, status, provider_order_id, created_at, last_sync_at')
    .or('status.in.(pending,processing,refilling,in_progress)');
  
  if (orderError) console.error('Error fetching orders:', orderError);
  else {
    console.log(`Found ${orders.length} orders in progress.`);
    orders.forEach(o => console.log(`- ID: ${o.id} | Status: ${o.status} | Last Sync: ${o.last_sync_at} | Created: ${o.created_at}`));
  }

  console.log('\n--- CHECKING CRON DIAGNOSTICS ---');
  const { data: diag, error: diagError } = await supabase.rpc('get_sync_diagnostics');
  if (diagError) console.error('Error fetching diagnostics:', diagError);
  else {
    console.log(JSON.stringify(diag, null, 2));
  }
}

checkStatus();
