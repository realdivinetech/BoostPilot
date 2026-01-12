import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function getUserInfo() {
  const { data, error } = await supabase.from('users').select('*').eq('id', 'e367faa8-ff77-444d-b895-bf7377203bfa').single();
  if (error) {
    console.error('Error fetching user:', error);
    return;
  }
  console.log('User:', data);
}

getUserInfo();
