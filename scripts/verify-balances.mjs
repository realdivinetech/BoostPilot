
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function main() {
  console.log('--- Verifying Database Consistency ---');

  // 1. Fetch FX Rates
  const { data: fxRates, error: fxErr } = await supabase
    .from('fx_rates')
    .select('target_currency, rate');
  
  if (fxErr) {
    console.error('Failed to fetch FX rates:', fxErr.message);
    process.exit(1);
  }

  const rateMap = new Map();
  fxRates.forEach(r => rateMap.set(r.target_currency, r.rate));
  rateMap.set('USD', 1);

  // 2. Fetch Users
  const { data: users, error: usersErr } = await supabase
    .from('users')
    .select('id, telegram_id, username, currency, balance, spent_balance');

  if (usersErr) {
    console.error('Failed to fetch users:', usersErr.message);
    process.exit(1);
  }

  console.log(`Total Users: ${users.length}`);

  let anomalies = [];
  users.forEach(u => {
    // Check if balance looks like it's still in display currency (highly likely if it's very large compared to USD)
    const currency = u.currency || 'USD';
    const rate = rateMap.get(currency) || 1;
    
    // We expect balance to be in USD. 
    // If it's in NGN (e.g., 1000) but stored as 1000, that's what we fixed.
    // After migration, it should be ~0.6 USD.
    
    if (u.balance > 100000 && currency === 'USD') {
        anomalies.push({
            user: u.username || u.telegram_id,
            balance: u.balance,
            currency: u.currency,
            reason: 'Unusually high USD balance'
        });
    }
  });

  if (anomalies.length > 0) {
    console.log('Anomalies found:', anomalies);
  } else {
    console.log('No obvious balance anomalies found in top users.');
  }

  // 3. Check some specific users if possible
  const testUser = users.find(u => u.username === 'test' || u.telegram_id === '540130635'); // Example ID from logs
  if (testUser) {
    console.log('Test User Status:', testUser);
  }

  console.log('--- Verification Complete ---');
}

main();
