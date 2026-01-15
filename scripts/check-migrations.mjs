import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkMigrations() {
  const { data, error } = await supabase
    .from('_supabase_migrations')
    .select('*')
    .order('version', { ascending: false })
    .limit(5);

  if (error) {
    console.error('Error fetching migrations:', error);
  } else {
    console.log('Recent Migrations:');
    data.forEach(m => console.log(`- ${m.version}: ${m.name}`));
  }
}

checkMigrations();
