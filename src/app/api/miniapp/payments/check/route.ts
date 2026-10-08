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
const KORAPAY_SECRET_KEY = process.env.KORAPAY_SECRET_KEY;
const KORAPAY_BASE_URL = "https://api.korapay.com/merchant/api/v1";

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

    // 0. Resolve the internal DB user id. transactions.user_id is the UUID
    //    primary key, NOT the Telegram numeric id, so filtering by tgUser.id
    //    directly always misses and returns a bogus 404.
    const { data: dbUser, error: dbUserError } = await adminSupabase
      .from('users')
      .select('id')
      .eq('telegram_id', tgUser.id)
      .single();

    if (dbUserError || !dbUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // 1. Get the transaction using admin client, scoped to the requesting user
    //    so any user can only inspect/confirm their own deposits.
    const { data: transaction, error: txError } = await adminSupabase
      .from('transactions')
      .select('*, users(*)')
      .eq('id', transactionId)
      .eq('user_id', dbUser.id)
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

    const gateway = transaction.metadata?.gateway || 'heleket';
    let finalStatus = 'pending';
    let providerResult: any = null;

    if (gateway === 'heleket') {
      // 2. Check status with Heleket
      const merchantId = HELEKET_MERCHANT_ID || HELEKET_SHOP_ID;
      if (!HELEKET_API_KEY || !merchantId) {
        return NextResponse.json({ error: 'Gateway configuration error' }, { status: 500 });
      }

      const data = { merchant_payment_uuid: invoiceId };
      const compactPayload = JSON.stringify(data);
      const b64Text = Buffer.from(compactPayload).toString('base64');
      const sign = crypto.createHash('md5').update(b64Text + HELEKET_API_KEY).digest('hex');

      // Try both endpoints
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
            providerResult = await response.json();
            success = true;
            break;
          }
        } catch (e) {
          console.error(`Error checking Heleket status at ${ep}:`, e);
        }
      }

      if (!success || !providerResult) {
        return NextResponse.json({ error: 'Failed to check status with provider' }, { status: 500 });
      }

      const result = providerResult.result || providerResult;
      const heleketStatus = result.status || result.payment_status;
      const isFinal = result.is_final || result.state === 2;

      // Calculate how long the transaction has been pending (in hours)
      const createdAt = new Date(transaction.created_at);
      const now = new Date();
      const hoursPending = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60);

      const isPaid = ['paid', 'paid_over', 'refund_paid'].includes(heleketStatus);
      const isFailed = ['fail', 'system_fail', 'refund_fail', 'cancel', 'wrong_amount'].includes(heleketStatus) || (isFinal && !isPaid) || (hoursPending > 24);

      if (isPaid) {
        finalStatus = 'success';
      } else if (isFailed) {
        finalStatus = 'failed';
      }
    } else if (gateway === 'korapay') {
      if (!KORAPAY_SECRET_KEY) {
        return NextResponse.json({ error: 'Gateway configuration error' }, { status: 500 });
      }

      const response = await fetch(`${KORAPAY_BASE_URL}/charges/${invoiceId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${KORAPAY_SECRET_KEY}`,
          'Content-Type': 'application/json'
        },
        cache: 'no-store'
      });

      if (!response.ok) {
        console.error('Korapay API Error:', await response.text());
        return NextResponse.json({ error: 'Failed to check status with Korapay' }, { status: 500 });
      }

      providerResult = await response.json();
      const kData = providerResult.data;

      if (kData.status === 'success') {
        finalStatus = 'success';
      } else if (['failed', 'cancelled', 'expired'].includes(kData.status)) {
        finalStatus = 'failed';
      }
    }

    // 4. Update transaction and balance if successful using admin client
    if (finalStatus === 'success' && transaction.status === 'pending') {
      let amountUSD = transaction.amount;
      
      if (gateway === 'heleket') {
        amountUSD = parseFloat(providerResult.result?.payment_amount_usd || providerResult.payment_amount_usd || transaction.amount);
      } else if (gateway === 'korapay') {
        const kData = providerResult.data;
        const amountPaidLocal = Number(kData.amount_paid ?? kData.amount ?? 0);
        const expectedAmountLocal = Number(transaction.metadata?.amount_local ?? kData.amount ?? 0);

        // The user was charged a ROUNDED local amount (create/route.ts
        // Math.round), so the paid amount may differ from the exact conversion
        // by a few local units. Accept up to 1 local unit or 1%; anything larger
        // is a wrong_amount and must fail rather than credit a float-derived
        // drift. Within tolerance, credit the intended USD charge.
        const tolerance = Math.max(1, Math.abs(expectedAmountLocal) * 0.01);
        if (Math.abs(amountPaidLocal - expectedAmountLocal) > tolerance) {
          await adminSupabase.from('transactions').update({
            status: 'failed',
            metadata: {
              ...transaction.metadata,
              check_payload: providerResult,
              failed_at: new Date().toISOString(),
              failure_reason: 'amount_mismatch'
            }
          }).eq('id', transaction.id);

          return NextResponse.json({
            success: true,
            status: 'failed',
            message: 'Paid amount does not match the requested charge.'
          });
        }

        amountUSD = transaction.amount;
      }
      
      // Use atomic RPC to process the successful deposit and avoid duplicate credits
      const manualReference = `manual_check_${transaction.id}_${new Date().toISOString()}`;
      const { data: _rpcResult, error: rpcError } = await adminSupabase.rpc('process_webhook_deposit_atomic', {
        p_transaction_id: transaction.id,
        p_user_id: transaction.user_id,
        p_gateway: gateway || 'manual',
        p_external_reference: manualReference,
        p_event_type: 'manual_check',
        p_amount_usd: amountUSD,
        p_metadata: {
          ...transaction.metadata,
          check_payload: providerResult,
          confirmed_at: new Date().toISOString(),
          confirmed_via: 'manual_check'
        }
      });

      if (rpcError) {
        console.error('Failed to process deposit via atomic RPC:', rpcError);
        return NextResponse.json({ error: 'Failed to update balance. Please contact support.' }, { status: 500 });
      }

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
          check_payload: providerResult,
          failed_at: new Date().toISOString()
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
