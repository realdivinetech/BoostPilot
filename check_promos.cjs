
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '.env.local');
const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const [key, ...value] = line.split('=');
  if (key && value) {
    env[key.trim()] = value.join('=').trim().replace(/^"(.*)"$/, '$1');
  }
});

const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkPromos() {
  console.log('Checking promos table...');
  const { data, error } = await supabase
    .from('promos')
    .select('*');

  if (error) {
    console.error('Error fetching promos:', error.message);
    return;
  }

  console.log(`Found ${data.length} promos`);
  if (data.length > 0) {
    console.log('First promo:', JSON.stringify(data[0], null, 2));
  }
}

checkPromos();
