const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Try to load from .env.local or .env
let envUrl = '';
let envKey = '';

const envPath = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  envUrl = content.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/)?.[1]?.trim();
  envKey = content.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/)?.[1]?.trim();
}

if (!envUrl || !envKey) {
    const envPath2 = path.join(process.cwd(), '.env');
    if (fs.existsSync(envPath2)) {
      const content = fs.readFileSync(envPath2, 'utf8');
      envUrl = envUrl || content.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/)?.[1]?.trim();
      envKey = envKey || content.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/)?.[1]?.trim();
    }
}

async function checkCounts() {
  const supabase = createClient(envUrl, envKey);
  
  const { count: sCount, error: sErr } = await supabase.from('services').select('*', { count: 'exact', head: true });
  const { count: cCount, error: cErr } = await supabase.from('categories').select('*', { count: 'exact', head: true });
  const { count: pCount, error: pErr } = await supabase.from('platforms').select('*', { count: 'exact', head: true });
  
  console.log('Total Counts (Service Role):');
  console.log('- Services:', sCount);
  console.log('- Categories:', cCount);
  console.log('- Platforms:', pCount);

  if (sCount > 0) {
    const { data: sample } = await supabase.from('services').select('*, categories(name), platforms(name)').limit(5);
    console.log('\nSample Services:');
    sample.forEach(s => {
      console.log(`- [${s.id}] ${s.name} | Cat: ${s.categories?.name} | Plat: ${s.platforms?.name} | Active: ${s.is_active}`);
    });
  }

  // Check RLS for anon
  const anonKey = ''; // We'll get this from .env too if possible
}

checkCounts();
