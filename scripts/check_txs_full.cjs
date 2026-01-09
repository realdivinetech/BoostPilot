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
    .select('type');
  
  if (error) {
    console.error('Error fetching transactions:', error);
    return;
  }
  const types = [...new Set(data.map(d => d.type))];
  console.log('All transaction types in DB:', types);

  const { data: deposits, error: depError } = await supabase
    .from('transactions')
    .select('id, type, status')
    .eq('type', 'add_fund');
  
  console.log('add_fund transactions found:', deposits?.length || 0);
}

listAll();
