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

async function checkPromos() {
  const { data, error } = await supabase.from('promos').select('*').limit(1);
  if (error) {
    console.error(error);
    return;
  }
  if (data.length > 0) {
    console.log('Columns in promos table:', Object.keys(data[0]));
  } else {
    console.log('Promos table is empty');
  }
}

checkPromos();
