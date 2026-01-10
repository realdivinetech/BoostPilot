
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://slhabalxiecobkzbkiqd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaGFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcwMDQ5MzEsImV4cCI6MjA4MjU4MDkzMX0.E3XCvPj7Ra3nTg8M2-Z5GaOvz430aVs4D-g-90bpZ_E';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkData() {
  console.log('Checking platforms...');
  const { data: platforms } = await supabase.from('platforms').select('*');
  console.log('Platforms:', platforms?.map(p => ({ id: p.id, name: p.name, type: typeof p.id })));

  console.log('\nChecking categories...');
  const { data: categories } = await supabase.from('categories').select('*');
  console.log('Categories:', categories?.map(c => ({ id: c.id, name: c.name, platform_id: c.platform_id })));

  console.log('\nChecking services...');
  const { data: services } = await supabase.from('services').select('*');
  console.log('Total Services:', services?.length);
  console.log('Active Services:', services?.filter(s => s.is_active !== false).length);
  
  if (services && services.length > 0) {
    console.log('Sample Services (is_active, platform_id, category_id, category):');
    services.slice(0, 10).forEach(s => {
      console.log(`ID: ${s.id}, Active: ${s.is_active}, P: ${s.platform_id}, C: ${s.category_id}, CatName: "${s.category}"`);
    });
  }
}

checkData();
