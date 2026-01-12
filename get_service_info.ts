import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function getServiceInfo() {
  const { data, error } = await supabase.from('services').select('*').eq('id', 11348).single();
  if (error) {
    console.error('Error fetching service:', error);
    return;
  }
  console.log('Service:', data);
}

getServiceInfo();
