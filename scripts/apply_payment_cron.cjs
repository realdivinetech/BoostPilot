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

async function applyMigration() {
  const migrationPath = path.resolve(process.cwd(), 'supabase/migrations/20260109150000_setup_payment_cron.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');

  console.log('Applying migration to schedule payment cron...');
  
  // Since we don't have execute_sql, we'll try to use a temporary function to run it
  // This is a common trick if the service role has enough permissions
  const { error } = await supabase.rpc('execute_migration', { sql_query: sql });

  if (error) {
    if (error.message.includes('not found')) {
        console.log('RPC "execute_migration" not found. Trying another way...');
        // Let's check if there's any other way to run SQL.
        // If not, I'll have to ask the user to run it or assume they will apply migrations.
        // But I want to be proactive.
        console.error('Cannot apply migration directly. Please ensure you run the SQL in 20260109150000_setup_payment_cron.sql in your Supabase SQL Editor.');
    } else {
        console.error('Error applying migration:', error);
    }
  } else {
    console.log('Migration applied successfully!');
  }
}

applyMigration();
