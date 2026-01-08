
const { createClient } = require('@supabase/supabase-js');
const url = 'https://tquzreoxkxtisssvubpd.supabase.co';
const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function checkTelegram() {
  const s = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const { data: platforms } = await s.from('platforms').select('*').ilike('name', 'Telegram');
  console.log('Telegram Platform:', platforms);
  
  const { data: categories } = await s.from('categories').select('*, platforms(name)').ilike('name', '%Telegram%');
  console.log('Telegram Categories:', categories);
}

checkTelegram();
