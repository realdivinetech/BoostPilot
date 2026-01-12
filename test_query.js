import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function testQuery() {
  console.log('Testing query syntax...');
  
  // Test 1: Current syntax
  const { data: d1, error: e1 } = await supabase
    .from('orders')
    .select('status')
    .not('status', 'in', '("cancelled","canceled","failed","refunded")')
    .limit(5);
    
  if (e1) console.error('Query 1 error:', e1);
  else console.log('Query 1 result count:', d1?.length);

  // Test 2: Array syntax (preferred)
  const { data: d2, error: e2 } = await supabase
    .from('orders')
    .select('status')
    .not('status', 'in', ['cancelled', 'canceled', 'failed', 'refunded'])
    .limit(5);

  if (e2) console.error('Query 2 error:', e2);
  else console.log('Query 2 result count:', d2?.length);
  
  // Test 3: Raw string without internal quotes
  const { data: d3, error: e3 } = await supabase
    .from('orders')
    .select('status')
    .not('status', 'in', '(cancelled,canceled,failed,refunded)')
    .limit(5);

  if (e3) console.error('Query 3 error:', e3);
  else console.log('Query 3 result count:', d3?.length);
}

testQuery();
