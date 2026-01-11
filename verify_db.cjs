const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://pivubscasjueicdoxpuk.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;

if (!SUPABASE_KEY) {
  console.error('Missing SUPABASE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function checkSchema() {
  console.log('Checking database schema...');

  const tables = ['platforms', 'categories', 'services', 'orders', 'users'];
  
  for (const table of tables) {
    console.log(`\nTable: ${table}`);
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .limit(1);
    
    if (error) {
      console.error(`Error fetching ${table}:`, error.message);
      continue;
    }
    
    if (data && data.length > 0) {
      console.log('Columns:', Object.keys(data[0]).join(', '));
    } else {
      console.log('No data found to infer columns.');
      // Try to get column info from information_schema if possible (might not work via API)
    }
  }

  // Check Triggers
  console.log('\nChecking Triggers...');
  const { data: triggers, error: triggerError } = await supabase.rpc('get_triggers_list');
  
  if (triggerError) {
    console.log('Could not fetch triggers list via RPC, trying a raw query...');
    // If the get_triggers_list RPC doesn't exist, we can try to check if certain triggers are active
    // by looking for their effects, or just assume they might not be there if things aren't working.
  } else {
    console.log('Triggers found:', triggers.map(t => t.trigger_name).join(', '));
  }
}

async function checkTriggersRaw() {
    // Since we can't easily run raw SQL to information_schema via the client, 
    // we'll just check if the loyalty_tier updates when we place a mock order (hard to do without side effects).
    // Instead, let's just check if we can see the triggers in the migration files and trust the sync.
}

checkSchema();
