const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const envPath = path.join(process.cwd(), '.env.local');
const content = fs.readFileSync(envPath, 'utf8');
const envUrl = content.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/)?.[1]?.trim();
const envKey = content.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/)?.[1]?.trim();

async function checkData() {
  const supabase = createClient(envUrl, envKey);
  
  console.log('--- Checking Platforms ---');
  const { data: platforms } = await supabase.from('platforms').select('*');
  console.log(platforms.map(p => ({ id: p.id, name: p.name })));

  console.log('\n--- Checking Categories ---');
  const { data: categories } = await supabase.from('categories').select('*');
  console.log(categories.map(c => ({ id: c.id, name: c.name, platform_id: c.platform_id })));

  console.log('\n--- Checking Services ---');
  const { data: services } = await supabase.from('services').select('*').limit(5);
  console.log(services.map(s => ({ 
    id: s.id, 
    name: s.name, 
    platform_id: s.platform_id, 
    category_id: s.category_id,
    category: s.category,
    is_active: s.is_active
  })));
}

checkData();
