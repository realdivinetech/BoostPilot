
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function checkOrder() {
  const { data, error } = await supabase
    .from('orders')
    .select(`
      *,
      services (
        name,
        provider_id,
        providers (
          name,
          api_url
        )
      )
    `)
    .ilike('id', 'd19c5aeb%')
    .single();

  if (error) {
    console.error('Error fetching order:', error);
    return;
  }

  console.log('Order Details:');
  console.log(JSON.stringify(data, null, 2));
}

checkOrder();
