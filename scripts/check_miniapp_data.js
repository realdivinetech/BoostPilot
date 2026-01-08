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
  const { data: platforms, error: pError } = await supabase.from('platforms').select('*');
  const { data: categories, error: cError } = await supabase.from('categories').select('*');
  const { data: services, error: sError } = await supabase.from('services').select('*');

  console.log('--- Platforms ---');
  if (pError) console.error(pError);
  else console.log(platforms.map(p => ({ id: p.id, name: p.name, is_active: p.is_active })));

  console.log('--- Categories ---');
  if (cError) console.error(cError);
  else console.log(categories.map(c => ({ id: c.id, name: c.name, platform_id: c.platform_id, is_active: c.is_active })));

  console.log('--- Services ---');
  if (sError) console.error(sError);
  else console.log(`Total services: ${services?.length}`);
  if (services) {
    console.log('Active services:', services.filter(s => s.is_active).length);
    console.log('Inactive services:', services.filter(s => !s.is_active).length);
    // Sample of first 5 services
    console.log('Sample services:', services.slice(0, 5).map(s => ({ id: s.id, name: s.name, is_active: s.is_active, category_id: s.category_id, platform_id: s.platform_id })));
  }

  const { data: orders, error: oError } = await supabase.from('orders').select('id, status, created_at').order('created_at', { ascending: false }).limit(10);
  console.log('--- Recent Orders ---');
  if (oError) console.error(oError);
  else console.log(orders);
}

checkData();
