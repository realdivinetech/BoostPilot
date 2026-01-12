import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function getFxRate() {
  const { data, error } = await supabase.from('fx_rates').select('*').eq('target_currency', 'NGN').single();
  if (error) {
    console.error('Error fetching FX rate:', error);
    return;
  }
  console.log('FX Rate:', data);
}

getFxRate();
