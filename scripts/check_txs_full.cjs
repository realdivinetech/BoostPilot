const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    content.split('\n').forEach(line => {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (match) {
        let value = match[2] || '';
        if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
        process.env[match[1]] = value;
      }
    });
  }
}

loadEnv();
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function listAll() {
  const { data, error } = await supabase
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
    .order('created_at', { ascending: false })
    .limit(10);
  
  if (error) {
    console.error('Error fetching transactions:', error);
    return;
  }
  console.log('Found transactions:', data.length);
  console.log(JSON.stringify(data.slice(0, 1), null, 2));
}

listAll();
