const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

async function checkRelationships() {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

  console.log('--- Platforms ---');
  const { data: platforms } = await supabase.from('platforms').select('*').eq('is_active', true);
  console.table(platforms.map(p => ({ id: p.id, name: p.name })));

  console.log('\n--- Categories ---');
  const { data: categories } = await supabase.from('categories').select('*, platforms:platform_id(name)').eq('is_active', true);
  console.table(categories.map(c => ({ 
    id: c.id, 
    name: c.name, 
    platform_id: c.platform_id,
    platform_name: c.platforms?.name
  })));

  console.log('\n--- Services ---');
  const { data: services } = await supabase.from('services').select('*, categories:category_id(name), platforms:platform_id(name)').eq('is_active', true);
  console.table(services.map(s => ({ 
    id: s.id, 
    name: s.name, 
    category_id: s.category_id,
    category_name: s.categories?.name,
    platform_id: s.platform_id,
    platform_name: s.platforms?.name
  })));
}

checkRelationships();
