const { createClient } = require('@supabase/supabase-js');

// Direct injection for testing
const SUPABASE_URL = 'https://ovskpkunmoxvbgemrepg.supabase.co';
const SUPABASE_ANON_KEY = 'YOUR_ANON_KEY_HERE'; // I need to get this from the environment or previous logs

async function testInitApi() {
  console.log('--- Testing MiniApp Init Data ---');
  
  // Note: This script needs to simulate a request to /api/miniapp/init 
  // which requires a telegram init data header. 
  // Since we can't easily generate a valid one here, we'll just check the DB directly 
  // with the same logic the API uses.

  const supabase = createClient(SUPABASE_URL, 'YOUR_SERVICE_ROLE_KEY_HERE');

  const [platforms, categories, services] = await Promise.all([
    supabase.from('platforms').select('*').eq('is_active', true).order('sort_order'),
    supabase.from('categories').select('*').eq('is_active', true).order('sort_order'),
    supabase.from('services').select('*, categories:category_id(*), platforms:platform_id(*)')
      .eq('is_active', true)
      .order('sort_order')
  ]);

  console.log('Platforms:', platforms.data?.length || 0);
  console.log('Categories:', categories.data?.length || 0);
  console.log('Services:', services.data?.length || 0);

  if (services.data && services.data.length > 0) {
    console.log('\nSample Service:', {
      id: services.data[0].id,
      name: services.data[0].name,
      platform: services.data[0].platforms?.name,
      category: services.data[0].categories?.name,
      platform_id: services.data[0].platform_id,
      category_id: services.data[0].category_id
    });
  }

  // Check for mismatches
  const orphans = services.data?.filter(s => !s.platform_id || !s.category_id);
  if (orphans?.length) {
    console.log('\nFound orphan services (missing IDs):', orphans.length);
  }

  const missingPlatform = services.data?.filter(s => s.platform_id && !platforms.data?.find(p => p.id === s.platform_id));
  if (missingPlatform?.length) {
    console.log('\nFound services with invalid platform_id:', missingPlatform.length);
  }

  const missingCategory = services.data?.filter(s => s.category_id && !categories.data?.find(c => c.id === s.category_id));
  if (missingCategory?.length) {
    console.log('\nFound services with invalid category_id:', missingCategory.length);
  }
}

testInitApi();
