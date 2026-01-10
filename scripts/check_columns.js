import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const envContent = fs.readFileSync('.env.local', 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const [key, ...value] = line.split('=');
  if (key && value) env[key.trim()] = value.join('=').trim();
});

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkColumns() {
  const { data, error } = await supabase.from('services').select('id, name, category, platform_id, category_id').limit(5);
  if (error) {
    console.error(error);
    return;
  }
  console.log('Sample data from services table:');
  console.table(data);

  const { data: cats, error: catError } = await supabase.from('categories').select('id, name').limit(5);
  if (catError) console.error(catError);
  else {
    console.log('Sample categories:');
    console.table(cats);
  }
}

checkColumns();
