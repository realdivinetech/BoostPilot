import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const envContent = fs.readFileSync('.env.local', 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const [key, ...value] = line.split('=');
  if (key && value) env[key.trim()] = value.join('=').trim();
});

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkRLS() {
  console.log('--- Checking RLS Policies ---');
  
  const { data, error } = await supabase.rpc('get_policies'); // This might not work depending on DB permissions
  
  if (error) {
    // Alternative: check if we can fetch data with the PUBLIC key
    const publicKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!publicKey) {
      console.log('No public key found in .env.local');
    } else {
      console.log('Testing with Public Anon Key...');
      const publicSupabase = createClient(supabaseUrl, publicKey);
      
      const { data: pData, error: pError } = await publicSupabase.from('platforms').select('*').limit(1);
      console.log('Platforms public access:', pError ? `Error: ${pError.message}` : 'Success');
      
      const { data: cData, error: cError } = await publicSupabase.from('categories').select('*').limit(1);
      console.log('Categories public access:', cError ? `Error: ${cError.message}` : 'Success');
      
      const { data: sData, error: sError } = await publicSupabase.from('services').select('*').limit(1);
      console.log('Services public access:', sError ? `Error: ${sError.message}` : 'Success');
    }
  } else {
    console.log('Policies:', data);
  }
}

checkRLS();
