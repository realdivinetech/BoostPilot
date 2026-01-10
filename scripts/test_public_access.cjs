const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://slhabalxiecobkzbkiqd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaGFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcwMDQ5MzEsImV4cCI6MjA4MjU4MDkzMX0.E3XCvPj7Ra3nTg8M2-Z5GaOvz430aVs4D-g-90bpZ_E';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testPublicAccess() {
  console.log('--- Testing Public Access (Anon Key) ---');

  const [
    platformsRes,
    categoriesRes,
    servicesRes
  ] = await Promise.all([
    supabase.from('platforms').select('*'),
    supabase.from('categories').select('*'),
    supabase.from('services').select('*')
  ]);

  console.log('\nResults with Anon Key:');
  console.log('- Platforms:', platformsRes.data?.length || 0, platformsRes.error ? `Error: ${platformsRes.error.message}` : '');
  console.log('- Categories:', categoriesRes.data?.length || 0, categoriesRes.error ? `Error: ${categoriesRes.error.message}` : '');
  console.log('- Services:', servicesRes.data?.length || 0, servicesRes.error ? `Error: ${servicesRes.error.message}` : '');

  if (servicesRes.data && servicesRes.data.length > 0) {
    console.log('\nSample Service from Anon Key:', servicesRes.data[0].name);
  } else {
    console.log('\nNO SERVICES VISIBLE WITH ANON KEY. This is likely an RLS issue.');
  }
}

testPublicAccess();
