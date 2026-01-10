
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://slhabalxiecobkzbkiqd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaGFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcwMDQ5MzEsImV4cCI6MjA4MjU4MDkzMX0.E3XCvPj7Ra3nTg8M2-Z5GaOvz430aVs4D-g-90bpZ_E';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkData() {
  console.log('Checking services with joined categories...');
  const { data: services, error } = await supabase
    .from('services')
    .select('id, name, categories:category_id(name), platforms:platform_id(id, name)')
    .limit(1);

  if (error) {
    console.error('Error:', error);
    return;
  }

  if (services && services.length > 0) {
    const s = services[0];
    console.log(`Service: ${s.id} ${s.name}`);
    console.log('Categories property type:', typeof s.categories);
    console.log('Is Categories array:', Array.isArray(s.categories));
    console.log('Categories content:', JSON.stringify(s.categories));
    
    console.log('Platforms property type:', typeof s.platforms);
    console.log('Is Platforms array:', Array.isArray(s.platforms));
    console.log('Platforms content:', JSON.stringify(s.platforms));
  }
}

checkData();
