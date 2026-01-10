
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://slhabalxiecobkzbkiqd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaGFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcwMDQ5MzEsImV4cCI6MjA4MjU4MDkzMX0.E3XCvPj7Ra3nTg8M2-Z5GaOvz430aVs4D-g-90bpZ_E';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkRLS() {
  console.log('Checking RLS policies...');
  const { data, error } = await supabase.rpc('get_policies_for_table', { table_name: 'services' });
  if (error) {
    // If rpc doesn't exist, we can try to infer from what we can see
    console.log('Could not use RPC, checking visibility...');
    const { count, error: countError } = await supabase
      .from('services')
      .select('*', { count: 'exact', head: true });
    
    console.log('Total visible services with anon key:', count);
    if (countError) console.error('Error:', countError);
  } else {
    console.log('Policies:', data);
  }
}

checkRLS();
