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
      
      const data = {
        amount: amtStr,
        currency: "USD",
        order_id: orderId,
        is_payment_multiple: true,
        lifetime: 3600,
        additional_data: `Add funds to BoostPilot wallet - User ${tgUser.id} (Original: $${baseAmountUSD.toFixed(2)}, Markup: ${gatewayMarkup}%)`,
        url_callback: WEBHOOK_URL ? `${WEBHOOK_URL}/webhook_heleket` : undefined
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

      // Round to 2 decimal places to avoid Korapay validation issues
      // For NGN, it's often better to use whole numbers
      const finalAmountRounded = targetCurrency === 'NGN' 
        ? Math.round(finalAmount) 
        : parseFloat(finalAmount.toFixed(2));
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://boostpilot.com');

      // Sanitize name and description to remove potentially problematic characters
      // Korapay is very strict: names should ideally be letters and spaces only
      const sanitizedName = (tgUser.first_name || `User ${tgUser.id}`)
        .replace(/[^a-zA-Z\s]/g, '') // Only allow letters and spaces
        .replace(/\s+/g, ' ') // Collapse multiple spaces
        .trim() || `User ${tgUser.id}`;
      
      const sanitizedDescription = `Deposit to BoostPilot - User ${tgUser.id}`.replace(/[^a-zA-Z0-9\s-]/g, '').trim();

      const korapayPayload = {
        amount: finalAmountRounded,
        currency: targetCurrency,
        reference: orderId,
        notification_url: WEBHOOK_URL ? `${WEBHOOK_URL}/webhook_korapay` : undefined,
        redirect_url: `${appUrl}/miniapp?tab=account&order_id=${orderId}`,
        customer: {
          email: `user_${tgUser.id}@boostpilot.com`.toLowerCase(),
          name: sanitizedName
        },
        description: sanitizedDescription,
        merchant_bears_cost: false
      };

      console.log('Initializing Korapay charge with payload:', JSON.stringify(korapayPayload, null, 2));

      const response = await fetch(`${KORAPAY_BASE_URL}/charges/initialize`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${KORAPAY_SECRET_KEY}`,
          'Content-Type': 'application/json',
          ...(KORAPAY_PUBLIC_KEY ? { 'x-pub-key': KORAPAY_PUBLIC_KEY } : {}) // Some accounts require public key in header
        },
        body: JSON.stringify(korapayPayload),
        cache: 'no-store'
      });

      const result = await response.json();

      if (!response.ok || !result.status || !result.data) {
        console.error('Korapay API Error Detailed:', {
          status: response.status,
          statusText: response.statusText,
          result,
          payload: korapayPayload
        });
        
        // If it's a validation error, try to extract a more helpful message
        let detailedError = result.message || 'Failed to create payment invoice';
        if (result.errors) {
            const errors = Object.entries(result.errors)
                .map(([field, msgs]) => `${field}: ${Array.isArray(msgs) ? msgs.join(', ') : msgs}`)
                .join('; ');
            if (errors) detailedError += ` (${errors})`;
        }

        return NextResponse.json({ 
          error: detailedError,
          details: result.errors || undefined
        }, { status: response.status || 500 });
      }

      const paymentUrl = result.data.checkout_url;
      const reference = result.data.reference;

      // Save Transaction (Always store USD amount for consistency)
      const { error: txError } = await adminSupabase.from('transactions').insert({
        user_id: dbUser.id,
        type: 'add_fund',
        amount: finalAmountUSD,
        currency: 'USD',
        reference: orderId,
        status: 'pending',
        metadata: {
          invoice_id: reference,
          gateway: 'korapay',
          user_currency: dbUser.currency || 'USD',
          payment_url: paymentUrl,
          amount_local: finalAmountRounded,
          currency_local: targetCurrency,
          fx_rate: fxRate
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
        invoiceId: reference 
      });
    }

  } catch (error: any) {
    console.error('Payment Creation Error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
