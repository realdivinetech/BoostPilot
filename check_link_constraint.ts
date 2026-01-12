import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

async function checkLinkConstraint() {
  const userId = 'e367faa8-ff77-444d-b895-bf7377203bfa';
  const longLink = 'a'.repeat(3000); // 3000 chars
  
  const payload = {
    p_user_id: userId,
    p_service_id: 11348,
    p_quantity: 100,
    p_charge: 64.04,
    p_charge_usd: 0.045,
    p_cost: 0.036,
    p_currency: "NGN",
    p_link: longLink,
    p_details: { username: "test" },
    p_promo_code: null,
    p_discount_amount: 0,
    p_drip: null
  };

  console.log('Testing RPC with 3000 char link...');
  const { data, error } = await supabase.rpc('create_order_atomic', payload);
  
  if (error) {
    console.error('RPC Error with long link:', error.message);
  } else {
    console.log('Success with long link! Order ID:', data);
  }
}

checkLinkConstraint();
