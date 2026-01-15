import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function verify() {
  console.log('Verifying database state...');
  
  // Try to get the function source
  // We'll try to query pg_proc via a generic 'rpc' if possible, 
  // but usually we need a specific RPC for this.
  
  const { data: funcSource, error: funcError } = await supabase.rpc('get_function_source', { 
    function_name: 'create_order_atomic' 
  });

  if (funcError) {
    console.log('get_function_source RPC failed, likely does not exist.');
    // Fallback: try to see if we can query it via a view if one was created
    const { data: procData, error: procError } = await supabase
      .from('_pg_proc_info') // Some setups create a view for this
      .select('prosrc')
      .eq('proname', 'create_order_atomic')
      .single();
      
    if (procError) {
      console.log('Could not verify function source via RPC or view.');
    } else {
      console.log('Function source found via view!');
      console.log('Contains epsilon:', procData.prosrc.includes('v_epsilon NUMERIC := 0.000001;'));
    }
  } else {
    console.log('Function source found via RPC!');
    console.log('Contains epsilon:', funcSource.includes('v_epsilon NUMERIC := 0.000001;'));
  }

  // Also check if the 'loyalty_tier' and other fields exist on users
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, balance, total_spent_usd, loyalty_tier')
    .limit(1)
    .single();

  if (userError) {
    console.error('Error checking user table:', userError);
  } else {
    console.log('User table check successful. Fields present:', Object.keys(user));
    console.log('Sample user loyalty tier:', user.loyalty_tier);
  }
}

verify();
