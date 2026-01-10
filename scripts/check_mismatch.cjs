const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://slhabalxiecobkzbkiqd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaGFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzAwNDkzMSwiZXhwIjoyMDgyNTgwOTMxfQ.HzfZ0uYvxbw7SxQAH9htLcrUEXbA3pNI-zEi3BpkuAA';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkDataMismatch() {
  console.log('--- Checking for Data Mismatches ---');

  const { data: platforms } = await supabase.from('platforms').select('id, name');
  const { data: categories } = await supabase.from('categories').select('id, name, platform_id');
  const { data: services } = await supabase.from('services').select('id, name, category, platform_id, category_id, is_active').limit(100);

  console.log('\nPlatforms:', platforms?.length || 0);
  console.table(platforms);

  console.log('\nCategories:', categories?.length || 0);
  console.table(categories);

  console.log('\nServices:', services?.length || 0);
  console.table(services.map(s => ({
    id: s.id,
    name: s.name,
    platform_id: s.platform_id,
    platform_name: platforms?.find(p => p.id === s.platform_id)?.name || 'NOT FOUND',
    category_id: s.category_id,
    category_name: categories?.find(c => c.id === s.category_id)?.name || 'NOT FOUND',
    active: s.is_active
  })));

  // Check if any services are active but filtered out by the logic
  console.log('\n--- Testing Filtering Logic Simulation ---');
  const activeServices = services?.filter(s => s.is_active !== false);
  console.log('Active services count:', activeServices?.length || 0);

  if (activeServices?.length > 0) {
    const testService = activeServices[0];
    console.log('\nTesting with service:', testService.name);
    console.log('id:', testService.id);
    console.log('platform_id:', testService.platform_id);
    console.log('category_id:', testService.category_id);
    
    const cat = categories?.find(c => c.id === testService.category_id);
    console.log('Matched category name:', cat?.name);
    
    const plat = platforms?.find(p => p.id === testService.platform_id);
    console.log('Matched platform name:', plat?.name);
  }
}

checkDataMismatch();
