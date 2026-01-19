import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.43.4';
import type { Database } from '../_shared/database.types.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

const supabase = createClient<Database>(supabaseUrl, supabaseKey);

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface CheckGatewayRequest {
  gatewayId: string;
  amountCents: number;
}

interface CheckGatewayResponse {
  success: boolean;
  enabled: boolean;
  canProcess: boolean;
  fee: {
    percentage: number;
    fixed: number;
    total: number;
  };
  limits: {
    minCents: number;
    maxCents: number;
    dailyLimitCents: number;
    monthlyLimitCents: number;
  };
  message: string;
}

async function checkGatewayAvailability(
  gatewayId: string,
  amountCents: number
): Promise<CheckGatewayResponse> {
  try {
    // Get gateway info
    const { data: gateway, error: gatewayError } = await supabase
      .from('payment_gateways')
      .select('*, gateway_limits(*)')
      .eq('id', gatewayId)
      .single();

    if (gatewayError || !gateway) {
      return {
        success: false,
        enabled: false,
        canProcess: false,
        fee: { percentage: 0, fixed: 0, total: 0 },
        limits: { minCents: 0, maxCents: 0, dailyLimitCents: 0, monthlyLimitCents: 0 },
        message: 'Gateway not found',
      };
    }

    // Check if gateway is enabled
    if (!gateway.enabled || gateway.status !== 'enabled') {
      return {
        success: false,
        enabled: false,
        canProcess: false,
        fee: { percentage: 0, fixed: 0, total: 0 },
        limits: {
          minCents: gateway.min_transaction_cents,
          maxCents: gateway.max_transaction_cents,
          dailyLimitCents: 0,
          monthlyLimitCents: 0,
        },
        message: `Gateway is ${gateway.status}`,
      };
    }

    // Get limits
    const limits = gateway.gateway_limits?.[0];
    if (!limits) {
      return {
        success: false,
        enabled: true,
        canProcess: false,
        fee: { percentage: 0, fixed: 0, total: 0 },
        limits: {
          minCents: gateway.min_transaction_cents,
          maxCents: gateway.max_transaction_cents,
          dailyLimitCents: 0,
          monthlyLimitCents: 0,
        },
        message: 'Gateway limits not configured',
      };
    }

    // Check min/max
    if (amountCents < gateway.min_transaction_cents) {
      return {
        success: false,
        enabled: true,
        canProcess: false,
        fee: { percentage: gateway.fee_percentage, fixed: gateway.fixed_fee_cents || 0, total: 0 },
        limits: {
          minCents: gateway.min_transaction_cents,
          maxCents: gateway.max_transaction_cents,
          dailyLimitCents: limits.daily_limit_cents,
          monthlyLimitCents: limits.monthly_limit_cents,
        },
        message: `Amount below minimum: $${(gateway.min_transaction_cents / 100).toFixed(2)}`,
      };
    }

    if (amountCents > gateway.max_transaction_cents) {
      return {
        success: false,
        enabled: true,
        canProcess: false,
        fee: { percentage: gateway.fee_percentage, fixed: gateway.fixed_fee_cents || 0, total: 0 },
        limits: {
          minCents: gateway.min_transaction_cents,
          maxCents: gateway.max_transaction_cents,
          dailyLimitCents: limits.daily_limit_cents,
          monthlyLimitCents: limits.monthly_limit_cents,
        },
        message: `Amount exceeds maximum: $${(gateway.max_transaction_cents / 100).toFixed(2)}`,
      };
    }

    // Check daily/monthly limits
    const today = new Date().toISOString().split('T')[0];
    const monthStart = new Date();
    monthStart.setDate(1);
    const monthStartStr = monthStart.toISOString().split('T')[0];

    const { data: dailyStats } = await supabase
      .from('gateway_daily_stats')
      .select('total_volume_cents')
      .eq('gateway_id', gatewayId)
      .eq('date', today)
      .single();

    const dailyVolume = dailyStats?.total_volume_cents || 0;
    if (dailyVolume + amountCents > limits.daily_limit_cents) {
      return {
        success: false,
        enabled: true,
        canProcess: false,
        fee: { percentage: gateway.fee_percentage, fixed: gateway.fixed_fee_cents || 0, total: 0 },
        limits: {
          minCents: gateway.min_transaction_cents,
          maxCents: gateway.max_transaction_cents,
          dailyLimitCents: limits.daily_limit_cents,
          monthlyLimitCents: limits.monthly_limit_cents,
        },
        message: `Daily limit would be exceeded`,
      };
    }

    // Calculate fees
    const percentageFee = Math.ceil(amountCents * (gateway.fee_percentage / 100));
    const fixedFee = gateway.fixed_fee_cents || 0;
    const totalFee = percentageFee + fixedFee;

    return {
      success: true,
      enabled: true,
      canProcess: true,
      fee: {
        percentage: gateway.fee_percentage,
        fixed: gateway.fixed_fee_cents || 0,
        total: totalFee,
      },
      limits: {
        minCents: gateway.min_transaction_cents,
        maxCents: gateway.max_transaction_cents,
        dailyLimitCents: limits.daily_limit_cents,
        monthlyLimitCents: limits.monthly_limit_cents,
      },
      message: 'Gateway available and amount is valid',
    };
  } catch (error) {
    console.error('Error checking gateway:', error);
    return {
      success: false,
      enabled: false,
      canProcess: false,
      fee: { percentage: 0, fixed: 0, total: 0 },
      limits: { minCents: 0, maxCents: 0, dailyLimitCents: 0, monthlyLimitCents: 0 },
      message: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

Deno.serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { gatewayId, amountCents } = (await req.json()) as CheckGatewayRequest;

    if (!gatewayId || !amountCents) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Missing gatewayId or amountCents',
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const result = await checkGatewayAvailability(gatewayId, amountCents);

    return new Response(JSON.stringify(result), {
      status: result.success ? 200 : 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in check_gateway function:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
