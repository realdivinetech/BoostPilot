import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

const HELEKET_API_KEY = process.env.HELEKET_API_KEY;
const HELEKET_SHOP_ID = process.env.HELEKET_SHOP_ID;
const HELEKET_MERCHANT_ID = process.env.HELEKET_MERCHANT_ID;
const HELEKET_BASE_URL = "https://api.heleket.com/v1";

export async function POST(req: NextRequest) {
  try {
    const tgUser = getTelegramUser(req);
    if (!tgUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { transactionId } = await req.json();

    if (!transactionId) {
      return NextResponse.json({ error: 'Transaction ID is required' }, { status: 400 });
    }

    const { createAdminClient } = await import('@/lib/supabase/admin');
    const adminSupabase = createAdminClient();
    
    // 1. Get the transaction using admin client
    const { data: transaction, error: txError } = await adminSupabase
      .from('transactions')
      .select('*, users(*)')
      .eq('id', transactionId)
      .single();

    if (txError || !transaction) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    }

    // Only allow checking pending transactions
    if (transaction.status !== 'pending') {
      return NextResponse.json({ 
        success: true, 
        status: transaction.status,
        message: `Transaction is already ${transaction.status}` 
      });
    }

    const invoiceId = transaction.metadata?.invoice_id;
    if (!invoiceId) {
      return NextResponse.json({ error: 'Invoice ID not found in metadata' }, { status: 400 });
    }

    // 2. Check status with Heleket
    const merchantId = HELEKET_MERCHANT_ID || HELEKET_SHOP_ID;
    if (!HELEKET_API_KEY || !merchantId) {
      return NextResponse.json({ error: 'Gateway configuration error' }, { status: 500 });
    }

    const data = { merchant_payment_uuid: invoiceId };
    const compactPayload = JSON.stringify(data);
    const b64Text = Buffer.from(compactPayload).toString('base64');
    const sign = crypto.createHash('md5').update(b64Text + HELEKET_API_KEY).digest('hex');

    // Try both endpoints as seen in the bot implementation
    let result: any = null;
    let success = false;

    for (const ep of ["/payment/info", "/payment/information"]) {
      try {
        const response = await fetch(`${HELEKET_BASE_URL}${ep}`, {
          method: 'POST',
          headers: {
            'merchant': merchantId,
            'Content-Type': 'application/json',
            'sign': sign
          },
          body: compactPayload,
          cache: 'no-store'
        });

        if (response.ok) {
          result = await response.json();
          success = true;
          break;
        }
      } catch (e) {
        console.error(`Error checking Heleket status at ${ep}:`, e);
      }
    }

    if (!success || !result) {
      return NextResponse.json({ error: 'Failed to check status with provider' }, { status: 500 });
    }

    const heleketStatus = result.result?.status || result.status;
    const isFinal = result.result?.is_final || result.is_final;
    
    // 3. Map Heleket status to our status
    let finalStatus = 'pending';
    if (['paid', 'paid_over', 'refund_paid'].includes(heleketStatus)) {
      finalStatus = 'success';
    } else if (['fail', 'system_fail', 'refund_fail', 'cancel', 'wrong_amount'].includes(heleketStatus) || isFinal === true) {
      if (!['paid', 'paid_over', 'refund_paid'].includes(heleketStatus)) {
        finalStatus = 'failed';
      }
    }

    // 4. Update transaction and balance if successful using admin client
    if (finalStatus === 'success' && transaction.status === 'pending') {
      const amountUSD = parseFloat(result.result?.payment_amount_usd || result.payment_amount_usd || transaction.amount);
      
      // Update transaction using admin client
      await adminSupabase.from('transactions').update({
        status: 'success',
        amount: amountUSD,
        metadata: {
          ...transaction.metadata,
          check_payload: result,
          confirmed_at: new Date().toISOString(),
          confirmed_via: 'manual_check',
          heleket_status: heleketStatus
        }
      }).eq('id', transaction.id);

      // Increment balance using admin client
      await adminSupabase.rpc('increment_balance', { 
        p_user_id: transaction.user_id, 
        p_amount: amountUSD 
      });

      return NextResponse.json({ 
        success: true, 
        status: 'success',
        message: 'Payment confirmed! Balance updated.'
      });
    } else if (finalStatus === 'failed') {
      await adminSupabase.from('transactions').update({
        status: 'failed',
        metadata: {
          ...transaction.metadata,
          check_payload: result,
          failed_at: new Date().toISOString(),
          heleket_status: heleketStatus
        }
      }).eq('id', transaction.id);

      return NextResponse.json({ 
        success: true, 
        status: 'failed',
        message: 'Payment failed or was canceled.'
      });
    }

    return NextResponse.json({ 
      success: true, 
      status: 'pending',
      message: 'Payment is still pending confirmation.'
    });

  } catch (error: any) {
    console.error('Payment Check Error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
