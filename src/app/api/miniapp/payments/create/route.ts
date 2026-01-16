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
const WEBHOOK_URL = process.env.WEBHOOK_URL;

export async function POST(req: NextRequest) {
  try {
    const tgUser = getTelegramUser(req);
    if (!tgUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { amountUSD, gateway } = await req.json();

    if (!amountUSD || isNaN(amountUSD) || amountUSD < 1) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 });
    }

    if (gateway !== 'heleket') {
      return NextResponse.json({ error: 'Invalid gateway' }, { status: 400 });
    }

    const { createAdminClient } = await import('@/lib/supabase/admin');
    const adminSupabase = createAdminClient();
    
    // Always use admin client for user lookup/creation
    const dbUser = await getOrCreateUser(adminSupabase, tgUser);

    if (!dbUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Check if gateway is enabled and get markup - using admin client (bypassing RLS)
    const { data: settings } = await adminSupabase
      .from('settings')
      .select('value')
      .eq('key', 'gateways')
      .single();
    
    const gatewaysConfig = settings?.value || {};
    if (!gatewaysConfig.heleket?.enabled) {
      return NextResponse.json({ error: 'Payment gateway is currently disabled' }, { status: 403 });
    }

    // Calculate final amount with gateway markup
    const gatewayMarkup = gatewaysConfig.heleket?.markup_pct || 0;
    const markupMultiplier = 1 + (gatewayMarkup / 100);
    const finalAmountUSD = parseFloat(amountUSD) * markupMultiplier;

    // Determine the best merchant ID to use (Heleket requires a valid UUID)
    const merchantId = HELEKET_MERCHANT_ID || HELEKET_SHOP_ID;

    if (!HELEKET_API_KEY || !merchantId) {
      console.error('Heleket config missing');
      return NextResponse.json({ error: 'Gateway configuration error' }, { status: 500 });
    }

    const orderId = crypto.randomUUID();
    const amtStr = finalAmountUSD.toFixed(2);
    
    const data = {
      amount: amtStr,
      currency: "USD",
      order_id: orderId,
      is_payment_multiple: true,
      lifetime: 3600,
      additional_data: `Add funds to BoostPilot wallet - User ${tgUser.id} (Original: $${parseFloat(amountUSD).toFixed(2)}, Markup: ${gatewayMarkup}%)`,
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

    // Save Transaction using admin client to bypass RLS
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

  } catch (error: any) {
    console.error('Payment Creation Error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
