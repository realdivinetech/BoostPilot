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

async function listCronJobs() {
  // We'll use a custom RPC to list all cron jobs since we can't query cron.job directly via PostgREST
  const { data, error } = await supabase.rpc('get_all_cron_jobs');
  
  if (error) {
    console.log('RPC "get_all_cron_jobs" not found. Creating it...');
    // Try to create the helper function
    const { error: createError } = await supabase.rpc('execute_sql', {
      sql: `
        CREATE OR REPLACE FUNCTION public.get_all_cron_jobs()
        RETURNS jsonb
        LANGUAGE plpgsql
        SECURITY DEFINER
        AS $$
        BEGIN
          RETURN (
            SELECT jsonb_agg(jsonb_build_object(
              'jobid', jobid,
              'schedule', schedule,
              'command', command,
              'nodename', nodename,
              'nodeport', nodeport,
              'database', database,
              'username', username,
              'active', active,
              'jobname', jobname
            ))
            FROM cron.job
          );
        END;
        $$;
      `
    });

    if (createError) {
        console.error('Failed to create helper function:', createError);
        // Fallback: Check if we can just try to call it again after a bit or use a different approach
        return;
    }
    
    // Call it again
    const { data: secondData, error: secondError } = await supabase.rpc('get_all_cron_jobs');
    if (secondError) console.error('Error fetching cron jobs:', secondError);
    else console.log(JSON.stringify(secondData, null, 2));
  } else {
    console.log(JSON.stringify(data, null, 2));
  }
}

listCronJobs();
