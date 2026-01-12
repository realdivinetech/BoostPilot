
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function testRpc() {
  const payload = {
    p_user_id: "e367faa8-ff77-444d-b895-bf7377203bfa",
    p_service_id: 11348,
    p_quantity: 100,
    p_charge: 64.04,
    p_charge_usd: 0.045,
    p_cost: 0.036,
    p_currency: "NGN",
    p_link: "https://t.me/test_channel_123",
    p_details: { username: "test_channel_123" },
    p_promo_code: null,
    p_discount_amount: 0,
    p_drip: null
  };

  console.log('Testing RPC create_order_atomic with payload:', payload);
  
  const { data, error } = await supabase.rpc('create_order_atomic', payload);
  
  if (error) {
    console.error('RPC Error:');
    console.error('  Message:', error.message);
    console.error('  Code:', error.code);
    console.error('  Details:', (error as any).details);
    console.error('  Hint:', (error as any).hint);
  } else {
    console.log('RPC Success! Order ID:', data);
  }
}

testRpc();
