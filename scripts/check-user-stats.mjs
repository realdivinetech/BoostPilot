
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkUserStats(userId) {
  console.log(`Checking stats for user: ${userId}`);
  
  // Get user stats from DB
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .single();
    
  if (userError) {
    console.error('Error fetching user:', userError);
    return;
  }
  
  console.log('FULL User Record:', user);
  
  // Calculate from orders
  const { data: orders, error: ordersError } = await supabase
    .from('orders')
    .select('*')
    .eq('user_id', userId);
    
  if (ordersError) {
    console.error('Error fetching orders:', ordersError);
    return;
  }
  
  console.log(`Total orders in DB: ${orders.length}`);
  const validOrders = orders.filter(o => !['cancelled', 'failed', 'refunded'].includes(o.status));
  console.log(`Valid orders: ${validOrders.length}`);
  validOrders.forEach(o => console.log(`- Order ${o.id}: status=${o.status}, charge=${o.charge}, currency=${o.currency}, charge_usd=${o.charge_usd}`));

  const totalChargeUsd = validOrders.reduce((sum, o) => sum + (Number(o.charge_usd) || 0), 0);
  console.log(`Calculated Total Charge USD: ${totalChargeUsd}`);
}

const targetUserId = '132c6e27-cf38-48b9-bcb2-b634726fc344'; // The user from the screenshot (I'll try to find them)
// Wait, I don't know the ID. Let's find the user "Defi Xpert" first.

async function checkAllOrders() {
  const { data: orders, error } = await supabase
    .from('orders')
    .select('id, user_id, charge, charge_usd, currency, status')
    .gt('charge', 0)
    .is('charge_usd', null);
    
  if (error) {
    console.error('Error fetching orders:', error);
    return;
  }
  
  console.log(`Found ${orders.length} orders with NULL charge_usd but charge > 0`);
  
  const { data: zeroOrders, error: zeroError } = await supabase
    .from('orders')
    .select('id, user_id, charge, charge_usd, currency, status')
    .gt('charge', 0)
    .eq('charge_usd', 0);
    
  if (zeroError) {
    console.error('Error fetching zero orders:', zeroError);
    return;
  }
  
  console.log(`Found ${zeroOrders.length} orders with 0 charge_usd but charge > 0`);
  if (zeroOrders.length > 0) {
    console.log('Sample zero orders:', zeroOrders.slice(0, 5));
  }
}

async function findUserAndCheck() {
  await checkAllOrders();
  const targetId = '132c6e27-cf38-48b9-bcb2-b634726fc344';
  await checkUserStats(targetId);
}

findUserAndCheck();
