const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
const https = require('https');

// Manually parse .env from bot directory
const envPath = path.resolve(__dirname, '..', 'bot', '.env');
if (!fs.existsSync(envPath)) {
  console.error('Error: .env file not found at', envPath);
  process.exit(1);
}
const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (match) {
    let value = match[2] || '';
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
    env[match[1]] = value;
  }
});

// Fallback for NEXT_PUBLIC prefix if needed
if (!env.NEXT_PUBLIC_SUPABASE_URL) env.NEXT_PUBLIC_SUPABASE_URL = env.SUPABASE_URL;
if (!env.SUPABASE_SERVICE_ROLE_KEY) env.SUPABASE_SERVICE_ROLE_KEY = env.SUPABASE_KEY;

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function diagnose() {
  console.log('--- DIAGNOSING SYNC ISSUES ---');

  // 1. Check Announcements
  console.log('\n[1/4] Checking Announcements...');
  const { data: ann, error: annError } = await supabase
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false });

  if (annError) console.error('Error fetching announcements:', annError);
  else {
    console.log(`Found ${ann.length} total announcements.`);
    ann.forEach(a => {
      console.log(`- ID: ${a.id} | Active: ${a.is_active} | Title: ${a.title} | Type: ${a.type}`);
    });
  }

  // 1b. Check Promos
  console.log('\n[1b/4] Checking Promos...');
  const { data: promos, error: promoError } = await supabase
    .from('promos')
    .select('*')
    .order('created_at', { ascending: false });

  if (promoError) {
    console.error('Error fetching promos:', promoError);
  } else {
    console.log(`Found ${promos.length} total promos.`);
    promos.forEach(p => {
      console.log(`- Code: ${p.code} | Active: ${p.active} | Value: ${p.value} ${p.discount_type}`);
    });
  }

  // 2. Check Sync Diagnostics via RPC
  console.log('\n[2/4] Checking Sync Diagnostics (pg_cron & pg_net)...');
  const { data: diag, error: diagError } = await supabase.rpc('get_sync_diagnostics');

  if (diagError) {
    console.log(`Note: RPC "get_sync_diagnostics" not found or failed: ${diagError.message}`);
    console.log('You may need to apply the 20260109130000_robust_sync.sql migration.');
  } else {
    console.log(`- Job Exists: ${diag.job_exists}`);
    console.log(`- Schedule: ${diag.schedule}`);
    console.log(`- Last Run Status: ${diag.last_run_status}`);
    console.log(`- Last Run Time: ${diag.last_run_time}`);
    if (diag.last_run_error) console.log(`- Last Run Error: ${diag.last_run_error}`);
    console.log(`- Extensions: pg_net=${diag.pg_net_enabled}, pg_cron=${diag.pg_cron_enabled}`);
  }

  // 3. Check Recent Orders needing sync
  console.log('\n[3/4] Checking Orders needing sync...');
  const { data: pendingOrders, error: orderError } = await supabase
    .from('orders')
    .select('id, status, provider_order_id, last_sync_at')
    .or('status.in.(pending,processing,refilling,in_progress)')
    .limit(10);

  if (orderError) {
    console.error('Error fetching orders:', orderError);
  } else {
    console.log(`Found ${pendingOrders.length} orders in progress.`);
    pendingOrders.forEach(o => {
      console.log(`- ID: ${o.id} | Status: ${o.status} | Last Sync: ${o.last_sync_at}`);
    });
  }

  // 5. Force Sync Call
  console.log('\n[5/4] Attempting to force sync orders via Edge Function...');
  const url = new URL(`${env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/sync_orders`);
  const options = {
    hostname: url.hostname,
    path: url.pathname,
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json'
    }
  };

  const req = https.request(options, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
      console.log(`Sync Response (${res.statusCode}):`, data);
    });
  });

  req.on('error', (e) => {
    console.error('Error forcing sync:', e.message);
  });

  req.write(JSON.stringify({}));
  req.end();
}

diagnose();
