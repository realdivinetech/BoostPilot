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

async function inspectZeroChargeOrder() {
  console.log('Inspecting order d19c5aeb...');

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select('*, services(name)')
    .eq('id', 'd19c5aeb-475a-4636-96b6-39775f0f353a')
    .single();

  if (orderError) {
    console.error('Error fetching order:', orderError);
    return;
  }

  console.log('Order Details:', JSON.stringify(order, null, 2));
}

inspectZeroChargeOrder();
