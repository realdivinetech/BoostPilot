const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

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

const supabase = createClient(supabaseUrl, supabaseKey);

async function forceSync() {
  console.log('--- FORCING SYNC ---');
  
  console.log('\n1. Invoking sync_orders...');
  const { data: orderData, error: orderError } = await supabase.functions.invoke('sync_orders');
  if (orderError) console.error('Order sync error:', orderError);
  else console.log('Order sync result:', JSON.stringify(orderData, null, 2));

  console.log('\n2. Invoking check_pending_payments...');
  const { data: payData, error: payError } = await supabase.functions.invoke('check_pending_payments');
  if (payError) console.error('Payment sync error:', payError);
  else console.log('Payment sync result:', JSON.stringify(payData, null, 2));
}

forceSync();
