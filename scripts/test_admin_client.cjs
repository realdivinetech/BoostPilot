const { createAdminClient } = require('../src/lib/supabase/admin');
const fs = require('fs');
const path = require('path');

// Mock process.env
const envPath = path.resolve(process.cwd(), '.env.local');
const content = fs.readFileSync(envPath, 'utf8');
content.split('\n').forEach(line => {
  const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (match) {
    let v = match[2] || '';
    if (v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1);
    process.env[match[1]] = v;
  }
});

async function test() {
  const adminClient = createAdminClient();
  const { data, error } = await adminClient
    .from('transactions')
    .select(`
      id, 
      user_id, 
      amount, 
      currency, 
      reference, 
      status, 
      created_at, 
      metadata, 
      users (
        username,
        first_name,
        last_name,
        telegram_id,
        balance,
        total_spent_usd,
        loyalty_tier
      )
    `)
    .eq('type', 'add_fund')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error:', error);
  } else {
    console.log('Found:', data.length);
  }
}

test();
