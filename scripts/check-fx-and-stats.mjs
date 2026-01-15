import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function main() {
  console.log('Checking FX rates...');
  const { data: rates, error } = await supabase
    .from('fx_rates')
    .select('*');
    
  if (error) {
    console.error('Error fetching FX rates:', error);
    return;
  }
  
  console.log('FX Rates:', rates);
  
  console.log('\nChecking test user stats...');
  // Find a user with total_spent_usd > 0
  const { data: users, error: userError } = await supabase
    .from('users')
    .select('id, telegram_id, username, balance, total_spent_usd, currency')
    .gt('total_spent_usd', 0)
    .limit(5);
    
  if (userError) {
    console.error('Error fetching users:', userError);
    return;
  }
  
  console.log('Users with stats:', users);
}

main();
