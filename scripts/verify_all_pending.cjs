const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Manual env loading
function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    content.split('\n').forEach(line => {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (match) {
        let value = match[2] || '';
        if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
        process.env[match[1]] = value;
      }
    });
  }
}

loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const heleketApiKey = process.env.HELEKET_API_KEY;
const heleketShopId = process.env.HELEKET_MERCHANT_ID;

if (!supabaseUrl || !supabaseKey || !heleketApiKey || !heleketShopId) {
  console.error('Missing required environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkStatus(tx) {
  const reference = tx.reference;
  const invoiceId = tx.metadata?.invoice_id || reference;

  const payloadToSign = { order_id: invoiceId };
  const compactJson = JSON.stringify(payloadToSign);
  const signature = crypto.createHash('md5').update(Buffer.from(compactJson).toString('base64') + heleketApiKey).digest('hex');

  const endpoints = [
    'https://api.heleket.com/v1/payment/info',
    'https://api.heleket.com/v1/payment/information'
  ];

  for (const ep of endpoints) {
    try {
      console.log(`Trying ${ep} for invoice ${invoiceId}...`);
      const response = await fetch(ep, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'merchant': heleketShopId,
          'sign': signature
        },
        body: compactJson
      });

      if (!response.ok) {
        console.log(`Response not ok: ${response.status} ${response.statusText}`);
        const text = await response.text();
        console.log(`Response body: ${text}`);
        continue;
      }

      const res = await response.json();
      console.log(`Response from ${ep}:`, JSON.stringify(res, null, 2));
      
      if (res.state === 1 || res.status === 'error') {
        console.log(`Heleket error: ${res.message || 'unknown error'}`);
        continue;
      }
      
      const result = res.result || res;
      const heleketStatus = result?.status || result?.payment_status;
      
      if (['paid', 'paid_over', 'refund_paid'].includes(heleketStatus)) {
        console.log(`Transaction ${tx.id} (${invoiceId}) is PAID. Crediting user ${tx.user_id}...`);
        
        const amountUSD = parseFloat(result.payment_amount_usd || result.amount || tx.amount);
        
        const { error: rpcError } = await supabase.rpc('increment_balance', {
          p_user_id: tx.user_id,
          p_amount: amountUSD
        });

        if (rpcError) {
          console.error(`Error crediting user ${tx.user_id}:`, rpcError);
          continue;
        }

        const { error: updateError } = await supabase
          .from('transactions')
          .update({
            status: 'success',
            metadata: {
              ...tx.metadata,
              heleket_status: heleketStatus,
              confirmed_via: 'manual_verify_all',
              confirmed_at: new Date().toISOString(),
              heleket_result: result,
              txid: result.txid,
              network: result.network,
              address: result.address
            }
          })
          .eq('id', tx.id);

        if (updateError) {
          console.error(`Error updating transaction ${tx.id}:`, updateError);
        } else {
          console.log(`Successfully credited $${amountUSD} to user.`);
        }
        return true;
      } else if (['fail', 'system_fail', 'refund_fail', 'cancel', 'wrong_amount'].includes(heleketStatus)) {
        await supabase.from('transactions').update({
          status: 'failed',
          metadata: { ...tx.metadata, heleket_status: heleketStatus, is_final: true }
        }).eq('id', tx.id);
        console.log(`Transaction ${tx.id} marked as failed (${heleketStatus}).`);
        return true;
      }
      return false;
    } catch (err) {
      console.error(`Error fetching from ${ep}:`, err);
    }
  }
  return false;
}

async function run() {
  const { data: txs, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('type', 'add_fund');

  if (error) {
    console.error('Error fetching transactions:', error);
    return;
  }

  // Filter for Heleket in JS
  const heleketTxs = txs.filter(tx => tx.metadata?.gateway === 'heleket');

  console.log(`Found ${heleketTxs.length} Heleket transactions:`);
  heleketTxs.forEach(tx => {
    console.log(`- ID: ${tx.id}, Status: ${tx.status}, Created: ${tx.created_at}, Invoice: ${tx.metadata?.invoice_id}`);
  });

  const pendingHeleketTxs = heleketTxs.filter(tx => tx.status === 'pending');
  console.log(`Checking ${pendingHeleketTxs.length} PENDING Heleket transactions...`);

  let creditedCount = 0;
  for (const tx of pendingHeleketTxs) {
    const wasCredited = await checkStatus(tx);
    if (wasCredited) creditedCount++;
  }

  console.log(`Done. Credited ${creditedCount} users.`);
}

run();
