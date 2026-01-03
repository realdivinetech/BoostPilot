const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');

async function test() {
  const env = fs.readFileSync('.env.local', 'utf8');
  const url = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/)[1].trim();
  const key = env.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/)[1].trim();
  const supabase = createClient(url, key);

  console.log('Fetching services...');
  const { data: services, error } = await supabase
    .from('services')
    .select('*, categories:category_id(*), platforms:platform_id(*), providers:provider_id(*)')
    .eq('is_active', true)
    .order('id');

  if (error) {
    console.error('Error:', error);
    return;
  }

  console.log('Found services:', services.length);
  if (services.length > 0) {
    console.log('First service platforms:', services[0].platforms);
    console.log('First service categories:', services[0].categories);
  }
}

test();
