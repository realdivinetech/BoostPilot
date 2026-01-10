const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://slhabalxiecobkzbkiqd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaGFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzAwNDkzMSwiZXhwIjoyMDgyNTgwOTMxfQ.HzfZ0uYvxbw7SxQAH9htLcrUEXbA3pNI-zEi3BpkuAA';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testInitData() {
  console.log('--- Simulating /api/miniapp/init ---');

  // 1. Get a test user
  const { data: users, error: userError } = await supabase.from('users').select('id, username').limit(1);
  if (userError || !users.length) {
    console.error('No users found to test with');
    return;
  }
  const testUser = users[0];
  console.log('Testing with user:', testUser.username, `(${testUser.id})`);

  const now = new Date().toISOString();

  const [
    announcementsRes,
    promosRes,
    platformsRes,
    categoriesRes,
    servicesRes,
    ordersRes
  ] = await Promise.all([
    supabase.from('announcements').select('*').order('created_at', { ascending: false }),
    supabase.from('promos').select('*').eq('active', true).gte('ends_at', now).lte('starts_at', now),
    supabase.from('platforms').select('*').order('sort_order', { ascending: true }),
    supabase.from('categories').select('*, platforms:platform_id(*)').order('sort_order', { ascending: true }),
    supabase.from('services').select('*, categories:category_id(*), platforms:platform_id(*), providers:provider_id(*)').order('sort_order', { ascending: true }),
    supabase.from('orders').select('*, services(*, providers(name), categories(name))').eq('user_id', testUser.id).limit(10)
  ]);

  console.log('\nResults:');
  console.log('- Announcements:', announcementsRes.data?.length || 0);
  console.log('- Promos:', promosRes.data?.length || 0);
  console.log('- Platforms:', platformsRes.data?.length || 0);
  console.log('- Categories:', categoriesRes.data?.length || 0);
  console.log('- Services:', servicesRes.data?.length || 0);
  console.log('- Orders:', ordersRes.data?.length || 0);

  console.log('Active Services Count:', servicesRes.data.filter(s => s.is_active !== false).length);
  console.log('Inactive Services Count:', servicesRes.data.filter(s => s.is_active === false).length);
  
  if (servicesRes.data.length > 0) {
    const s = servicesRes.data[0];
    console.log('Service Category String:', s.category);
    console.log('Service Categories Object Name:', s.categories?.name);
  }

  if (categoriesRes.data && categoriesRes.data.length > 0) {
    const c = categoriesRes.data[0];
    console.log('\nSample Category:', {
      id: c.id,
      name: c.name,
      platform_id: c.platform_id,
      has_platform_obj: !!c.platforms,
      platform_name: c.platforms?.name
    });
  }
}

testInitData();
