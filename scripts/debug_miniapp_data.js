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

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing env vars');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkData() {
  console.log('--- Checking Platforms ---');
  const { data: platforms, error: pError } = await supabase.from('platforms').select('*');
  if (pError) console.error('Platforms error:', pError);
  else {
    console.log(`Found ${platforms.length} platforms:`);
    platforms.forEach(p => console.log(`- [${p.id}] ${p.name} (Active: ${p.is_active})`));
  }

  console.log('\n--- Checking Categories ---');
  const { data: categories, error: cError } = await supabase.from('categories').select('*');
  if (cError) console.error('Categories error:', cError);
  else {
    console.log(`Found ${categories.length} categories:`);
    categories.forEach(c => console.log(`- [${c.id}] ${c.name} (Platform ID: ${c.platform_id}, Active: ${c.is_active})`));
  }

  console.log('\n--- Checking Services ---');
  const { data: services, error: sError } = await supabase.from('services').select('*');
  if (sError) console.error('Services error:', sError);
  else {
    console.log(`Found ${services.length} services:`);
    const activeServices = services.filter(s => s.is_active);
    console.log(`- Active: ${activeServices.length}`);
    activeServices.forEach(s => {
      console.log(`  - [${s.id}] ${s.name} (Platform ID: ${s.platform_id}, Category ID: ${s.category_id})`);
    });
  }
}

checkData();
