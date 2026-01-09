const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Manual .env parsing
const envPath = path.join(__dirname, '..', '.env');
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

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function checkCron() {
  console.log('--- CHECKING CRON JOBS ---');
  
  // Try to query cron schema - this usually requires elevated permissions
  // but let's see what we can find via RPC or direct query if enabled
  
  console.log('\n[1/2] Checking extensions...');
  const { data: extensions, error: extError } = await supabase
    .from('pg_extension')
    .select('extname');
  
  if (extError) {
    console.log('Error checking extensions:', extError.message);
  } else {
    console.log('Enabled extensions:', extensions.map(e => e.extname).join(', '));
  }

  console.log('\n[2/2] Checking for pending notifications...');
  const { data: notifs, error: notifError } = await supabase
    .from('notifications')
    .select('count')
    .eq('status', 'queued');
    
  if (notifError) {
    console.log('Error checking notifications:', notifError.message);
  } else {
    console.log(`There are ${notifs[0]?.count || 0} notifications currently in 'queued' status.`);
  }

  // Check if we can see the sync-orders job via a custom RPC if we create one now
  console.log('\n[3] Attempting to create a temporary diagnostic RPC...');
  const sql = `
    CREATE OR REPLACE FUNCTION check_cron_status()
    RETURNS jsonb
    LANGUAGE plpgsql
    SECURITY DEFINER
    AS $$
    DECLARE
      v_jobs jsonb;
      v_runs jsonb;
    BEGIN
      SELECT jsonb_agg(j) INTO v_jobs FROM cron.job j;
      SELECT jsonb_agg(r) INTO v_runs FROM (
        SELECT * FROM cron.job_run_details 
        ORDER BY start_time DESC 
        LIMIT 5
      ) r;
      RETURN jsonb_build_object('jobs', v_jobs, 'recent_runs', v_runs);
    END;
    $$;
  `;
  
  // We can't run arbitrary SQL via the JS client unless we have an RPC for it.
  // So we'll skip this and try to use the CLI if possible.
}

checkCron();
