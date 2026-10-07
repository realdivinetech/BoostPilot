import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { getOrCreateUser } from '@/lib/supabase/user';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

const HELEKET_API_KEY = process.env.HELEKET_API_KEY;
const HELEKET_SHOP_ID = process.env.HELEKET_SHOP_ID;
const HELEKET_MERCHANT_ID = process.env.HELEKET_MERCHANT_ID;
const HELEKET_BASE_URL = "https://api.heleket.com/v1";
const KORAPAY_SECRET_KEY = process.env.KORAPAY_SECRET_KEY;
const KORAPAY_PUBLIC_KEY = process.env.KORAPAY_PUBLIC_KEY;
const KORAPAY_BASE_URL = "https://api.korapay.com/merchant/api/v1";
const WEBHOOK_URL = process.env.WEBHOOK_URL;

export async function POST(req: NextRequest) {
  try {
    const tgUser = getTelegramUser(req);
    if (!tgUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { amount, currency, gateway } = await req.json();
    const inputCurrency = currency || 'USD';
    const targetCurrency = inputCurrency; // Gateway target currency defaults to input currency

    if (!amount || isNaN(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 });
    }

    if (gateway !== 'heleket' && gateway !== 'korapay') {
      return NextResponse.json({ error: 'Invalid gateway' }, { status: 400 });
    }

    const { createAdminClient } = await import('@/lib/supabase/admin');
    const adminSupabase = createAdminClient();
    
    // Always use admin client for user lookup/creation
    const dbUser = await getOrCreateUser(adminSupabase, tgUser);

    if (!dbUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Convert input amount to USD if it's not in USD
    let baseAmountUSD = parseFloat(amount);
    let inputFxRate = 1.0;

    if (inputCurrency !== 'USD') {
      const { data: fxData } = await adminSupabase
        .from('fx_rates')
        .select('rate')
        .eq('target_currency', inputCurrency)
        .maybeSingle();

      if (!fxData || !fxData.rate) {
        return NextResponse.json({ error: `Exchange rate for ${inputCurrency} not available` }, { status: 500 });
      }
      inputFxRate = fxData.rate;
      baseAmountUSD = baseAmountUSD / inputFxRate;
    }

    if (baseAmountUSD < 0.1) { // Minimum $0.10
      return NextResponse.json({ error: 'Minimum deposit is $0.10 equivalent' }, { status: 400 });
    }

    // Check if gateway is enabled and get markup - using admin client (bypassing RLS)
    const { data: settings } = await adminSupabase
      .from('settings')
      .select('value')
      .eq('key', 'gateways')
      .maybeSingle();
    
    const gatewaysConfig = settings?.value || {};
    const config = gatewaysConfig[gateway] || {};
    
    if (!config.enabled) {
      return NextResponse.json({ error: 'Payment gateway is currently disabled' }, { status: 403 });
    }

    // Get the webhook URL for this gateway from the database
    const { data: gatewayData, error: _gatewayError } = await adminSupabase
      .from('payment_gateways')
      .select('webhook_url')
      .eq('name', gateway)
      .maybeSingle();
    
    const gatewayWebhookUrl = gatewayData?.webhook_url || null;

    // Gateway-specific min/max validation
    if (config.min_deposit || config.max_deposit) {
      const limitCurrency = config.limit_currency || 'USD';
      let limitFxRate = 1.0;

      if (limitCurrency !== 'USD') {
        const { data: limitFxData } = await adminSupabase
          .from('fx_rates')
          .select('rate')
          .eq('target_currency', limitCurrency)
          .maybeSingle();
        
        if (limitFxData?.rate) {
          limitFxRate = limitFxData.rate;
        }
      }

      if (config.min_deposit) {
        const minUSD = config.min_deposit / limitFxRate;
        if (baseAmountUSD < (minUSD - 0.0001)) {
          return NextResponse.json({ 
            error: `Minimum deposit for this gateway is ${config.min_deposit} ${limitCurrency}` 
          }, { status: 400 });
        }
      }

      if (config.max_deposit) {
        const maxUSD = config.max_deposit / limitFxRate;
        if (baseAmountUSD > (maxUSD + 0.0001)) {
          return NextResponse.json({ 
            error: `Maximum deposit for this gateway is ${config.max_deposit} ${limitCurrency}` 
          }, { status: 400 });
        }
      }
    }

    // Calculate final amount with gateway markup
    const gatewayMarkup = config.markup_pct || 0;
    const markupMultiplier = 1 + (gatewayMarkup / 100);
    const finalAmountUSD = baseAmountUSD * markupMultiplier;

    const orderId = crypto.randomUUID();

    if (gateway === 'heleket') {
      // Determine the best merchant ID to use (Heleket requires a valid UUID)
      const merchantId = HELEKET_MERCHANT_ID || HELEKET_SHOP_ID;

      if (!HELEKET_API_KEY || !merchantId) {
        console.error('Heleket config missing');
        return NextResponse.json({ error: 'Gateway configuration error' }, { status: 500 });
      }

      const amtStr = finalAmountUSD.toFixed(2);
      
      const botUsername = process.env.BOT_USERNAME || 'boost_pilotbot';
      const data = {
        amount: amtStr,
        currency: "USD",
        order_id: orderId,
        is_payment_multiple: true,
        lifetime: 3600,
        additional_data: `Add funds to BoostPilot wallet - User ${tgUser.id} (Original: $${baseAmountUSD.toFixed(2)}, Markup: ${gatewayMarkup}%)`,
        url_callback: gatewayWebhookUrl || (WEBHOOK_URL ? `${WEBHOOK_URL}/webhook_heleket` : undefined),
        url_success: `https://t.me/${botUsername}/app?startapp=order_id_${orderId}`,
        url_return: `https://t.me/${botUsername}/app?startapp=order_id_${orderId}`
      };

      // Build compact JSON for signature (no spaces)
      const compactPayload = JSON.stringify(data);
      
      const b64Text = Buffer.from(compactPayload).toString('base64');
      const sign = crypto.createHash('md5').update(b64Text + HELEKET_API_KEY).digest('hex');

      const response = await fetch(`${HELEKET_BASE_URL}/payment`, {
        method: 'POST',
        headers: {
          'merchant': merchantId,
          'Content-Type': 'application/json',
          'sign': sign
        },
        body: compactPayload,
        cache: 'no-store'
      });

      const result = await response.json();

      if (!response.ok) {
        console.error('Heleket API Error:', result);
        return NextResponse.json({ error: result.message || 'Failed to create invoice' }, { status: 500 });
      }

      const invoiceId = result.result?.merchant_payment_uuid || result.merchant_payment_uuid || result.uuid || result.invoice_id;
      const paymentUrl = result.result?.payment_url || result.result?.url || result.url || result.payment_url;

      // Save Transaction
      const { error: txError } = await adminSupabase.from('transactions').insert({
        user_id: dbUser.id,
        type: 'add_fund',
        amount: parseFloat(amtStr),
        currency: 'USD',
        reference: orderId,
        status: 'pending',
        metadata: {
          invoice_id: invoiceId,
          gateway: 'heleket',
          user_currency: dbUser.currency || 'USD',
          payment_url: paymentUrl
        }
      });

      if (txError) {
        console.error('Failed to record pending transaction:', txError);
        return NextResponse.json({ error: 'Failed to initialize deposit in database' }, { status: 500 });
      }

      return NextResponse.json({ 
        success: true, 
        paymentUrl, 
        orderId,
        invoiceId 
      });
    } else if (gateway === 'korapay') {
      if (!KORAPAY_SECRET_KEY) {
        console.error('Korapay config missing');
        return NextResponse.json({ error: 'Gateway configuration error' }, { status: 500 });
      }

      // Check if currency is allowed
      const allowedCurrencies = config.allowed_currencies || ['NGN'];
      if (!allowedCurrencies.includes(targetCurrency)) {
        return NextResponse.json({ error: `Currency ${targetCurrency} not supported by this gateway` }, { status: 400 });
      }

      let finalAmount = finalAmountUSD;
      let fxRate = 1.0;

      if (targetCurrency !== 'USD') {
        // Fetch exchange rate
        const { data: fxData } = await adminSupabase
          .from('fx_rates')
          .select('rate')
          .eq('target_currency', targetCurrency)
          .single();

        if (!fxData || !fxData.rate) {
          return NextResponse.json({ error: `Exchange rate for ${targetCurrency} not available` }, { status: 500 });
        }
        
        fxRate = fxData.rate;
        finalAmount = finalAmountUSD * fxRate;
      }

      // Use 2 decimal places for all currencies as Korapay supports decimals
      const finalAmountFixed = parseFloat(finalAmount.toFixed(2));
      const _appUrl = process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://boostpilot.com');

      let sanitizedName = (tgUser.first_name || `User ${tgUser.id}`)
        .replace(/[^a-zA-Z0-9\s]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      
      if (!sanitizedName.includes(' ')) {
        sanitizedName = `${sanitizedName} ${tgUser.last_name || 'Customer'}`.trim();
      }

      const sanitizedDescription = `Deposit ${finalAmountFixed} ${targetCurrency}`
        .replace(/[^a-zA-Z0-9\s]/g, '')
        .trim();

      // Use a shorter reference for Korapay (max 50 chars recommended)
      const korapayReference = orderId.replace(/-/g, '').slice(0, 20);

      // Korapay documentation states amount should be an Integer (for NGN, it's Naira, not kobo)
      // Sending decimals often causes VALIDATION_ERROR
      const korapayAmount = Math.round(finalAmountFixed);

      // Ensure webhook URL doesn't have double slashes
      const getWebhookUrl = () => {
        // Use database-configured webhook URL first, fall back to environment variable
        if (gatewayWebhookUrl) {
          return gatewayWebhookUrl;
        }
        if (!WEBHOOK_URL) return undefined;
        const base = WEBHOOK_URL.endsWith('/') ? WEBHOOK_URL.slice(0, -1) : WEBHOOK_URL;
        return `${base}/webhook_korapay`;
      };

      const botUsername = process.env.BOT_USERNAME || 'boost_pilotbot';
      const korapayPayload = {
        amount: korapayAmount,
        currency: targetCurrency,
        reference: korapayReference,
        notification_url: getWebhookUrl(),
        redirect_url: `https://t.me/${botUsername}/app?startapp=order_id_${orderId}`,
        customer: {
          email: `user_${tgUser.id}@boostpilot.com`.toLowerCase(),
          name: sanitizedName
        },
        narration: sanitizedDescription, // Redirect API uses 'narration' instead of 'description'
        merchant_bears_cost: true
      };

      console.log('Korapay Initialization Payload:', JSON.stringify(korapayPayload, null, 2));

      if (!korapayPayload.notification_url) {
        console.error('Korapay webhook URL is not configured (payment_gateways.webhook_url or WEBHOOK_URL missing).');
        return NextResponse.json({ error: 'Gateway configuration error (missing webhook URL)' }, { status: 500 });
      }

      const response = await fetch(`${KORAPAY_BASE_URL}/charges/initialize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${KORAPAY_SECRET_KEY}`,
          ...(KORAPAY_PUBLIC_KEY ? { 'x-pub-key': KORAPAY_PUBLIC_KEY } : {})
        },
        body: JSON.stringify(korapayPayload)
      });

      const result = await response.json();
      console.log('Korapay API Response:', JSON.stringify(result, null, 2));

      // Fix: Korapay returns status: true (boolean), not status: 'success' (string)
      const isSuccessful = response.ok && (result.status === true || result.status === 'success') && result.data?.checkout_url;

      if (!isSuccessful) {
        console.error('Korapay initialization failed:', result);
        let detailedError = result.message || 'Failed to create payment invoice';
        
        // Extract field-specific errors if available
        const errorsObj = result.errors || result.data;
        if (errorsObj && typeof errorsObj === 'object' && !Array.isArray(errorsObj)) {
            const errorItems = Object.entries(errorsObj)
                .map(([field, msgs]) => {
                  const message = typeof msgs === 'object' ? JSON.stringify(msgs) : msgs;
                  return `${field}: ${Array.isArray(msgs) ? msgs.join(', ') : message}`;
                });
            if (errorItems.length > 0) detailedError += ` (${errorItems.join('; ')})`;
        }

        return NextResponse.json({ 
          error: detailedError,
          details: result 
        }, { status: 400 });
      }

      const paymentUrl = result.data.checkout_url;
      const invoiceId = result.data.reference;

      // Save Transaction (Always store USD amount for consistency)
      const { error: txError } = await adminSupabase.from('transactions').insert({
        user_id: dbUser.id,
        type: 'add_fund',
        amount: finalAmountUSD,
        currency: 'USD',
        reference: orderId,
        status: 'pending',
        metadata: {
          invoice_id: invoiceId,
          gateway: 'korapay',
          user_currency: dbUser.currency || 'USD',
          payment_url: paymentUrl,
          amount_local: korapayAmount, // Use the actual amount sent to Korapay
          currency_local: targetCurrency,
          fx_rate: fxRate,
          korapay_reference: korapayReference
        }
      });

      if (txError) {
        console.error('Failed to record pending transaction:', txError);
        return NextResponse.json({ error: 'Failed to initialize deposit in database' }, { status: 500 });
      }

      return NextResponse.json({ 
        success: true,
        paymentUrl,
        orderId,
        invoiceId
      });
    }

  } catch (error: any) {
    console.error('Payment Creation Error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
