import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function listServices() {
  const { data, error } = await supabase.from('services').select('id, name, is_active').limit(10);
  if (error) {
    console.error('Error fetching services:', error);
    return;
  }
  console.log('Services:', data);
}

listServices();
