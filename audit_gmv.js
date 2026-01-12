import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing environment variables.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function auditGMV() {
  console.log('--- GMV Audit ---');
  
  // 1. Total orders count
  const { count, error: countErr } = await supabase
    .from('orders')
    .select('*', { count: 'exact', head: true });
    
  if (countErr) {
    console.error('Error fetching order count:', countErr);
  } else {
    console.log('Total Orders:', count);
  }

  // 2. Orders by status
  const { data: statusStats, error: statusErr } = await supabase
    .from('orders')
    .select('status');
    
  if (statusErr) {
    console.error('Error fetching order statuses:', statusErr);
  } else {
    const counts = (statusStats || []).reduce((acc, o) => {
      acc[o.status] = (acc[o.status] || 0) + 1;
      return acc;
    }, {});
    console.log('Orders by status:', counts);
  }

  // 3. Charges check
  const { data: charges, error: chargesErr } = await supabase
    .from('orders')
    .select('id, charge_usd, charge, currency, status');
    
  if (chargesErr) {
    console.error('Error fetching charges:', chargesErr);
  } else {
    const filtered = (charges || []).filter(o => !['cancelled', 'canceled', 'failed', 'refunded'].includes(o.status));
    console.log('Orders contributing to GMV (filtered by status):', filtered.length);
    
    const totalGmv = filtered.reduce((sum, o) => {
      return sum + Number(o.charge_usd || 0);
    }, 0);
    
    const totalChargeLocal = filtered.reduce((sum, o) => {
      return sum + Number(o.charge || 0);
    }, 0);

    console.log('Calculated GMV (USD from charge_usd):', totalGmv);
    console.log('Calculated Local Charge Sum:', totalChargeLocal);
    
    if (filtered.length > 0) {
      console.log('Sample order:', filtered[0]);
    }
  }

  console.log('--- End Audit ---');
}

auditGMV();
