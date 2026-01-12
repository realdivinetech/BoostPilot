import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

async function addBalance() {
  const userId = 'e367faa8-ff77-444d-b895-bf7377203bfa';
  const { data, error } = await supabase
    .from('users')
    .update({ balance: 1000 })
    .eq('id', userId)
    .select();
    
  if (error) {
    console.error('Error adding balance:', error);
  } else {
    console.log('Balance updated successfully:', data[0].balance);
  }
}

addBalance();
