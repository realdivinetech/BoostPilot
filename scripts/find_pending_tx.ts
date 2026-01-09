import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function findPending() {
  const { data, error } = await supabase
    .from('transactions')
    .select('*, users(telegram_id, username)')
    .eq('status', 'pending')
    .eq('type', 'add_fund')
    .order('created_at', { ascending: false })
    .limit(5);

  if (error) {
    console.error('Error fetching transactions:', error);
    return;
  }

  console.log('Recent Pending Transactions:');
  console.log(JSON.stringify(data, null, 2));
}

findPending();
