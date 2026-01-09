const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const envContent = fs.readFileSync('.env.local', 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const [key, ...rest] = line.split('=');
  const value = rest.join('=');
  if (key && value) env[key.trim()] = value.trim();
});

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTransactions() {
  const { data, error, count } = await supabase
    .from('transactions')
    .select('id, type, status, created_at', { count: 'exact' })
    .eq('type', 'add_fund')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching transactions:', error);
  } else {
    console.log('Found', count, 'add_fund transactions');
    console.log('Sample:', JSON.stringify(data.slice(0, 5), null, 2));
  }
}

checkTransactions();
