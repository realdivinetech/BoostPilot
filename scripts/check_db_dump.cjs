const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Manually parse .env from bot directory
const envPath = path.resolve(__dirname, '..', 'bot', '.env');
if (!fs.existsSync(envPath)) {
  console.error('Error: .env file not found at', envPath);
  process.exit(1);
}
const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (match) {
    let value = match[2] || '';
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
    env[match[1]] = value;
  }
});

// Fallback for NEXT_PUBLIC prefix if needed
if (!env.NEXT_PUBLIC_SUPABASE_URL) env.NEXT_PUBLIC_SUPABASE_URL = env.SUPABASE_URL;
if (!env.SUPABASE_SERVICE_ROLE_KEY) env.SUPABASE_SERVICE_ROLE_KEY = env.SUPABASE_KEY;

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function checkAll() {
  console.log('--- FETCHING ALL RELEVANT DATA ---');

  console.log('\n[ANNOUNCEMENTS]');
  const { data: ann } = await supabase.from('announcements').select('*');
  console.table(ann);

  console.log('\n[PROMOS]');
  const { data: promos } = await supabase.from('promos').select('*');
  console.table(promos);

  console.log('\n[SERVICES - FIRST 10]');
  const { data: services } = await supabase.from('services').select('id, name, is_active').limit(10);
  console.table(services);

  console.log('\n[NOTIFICATIONS - RECENT 10]');
  const { data: notifs } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(10);
  console.table(notifs);
}

checkAll();
