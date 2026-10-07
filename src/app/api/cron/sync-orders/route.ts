import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireCronAuth } from '@/lib/api/cron';
export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function GET(req: Request) {
  const auth = requireCronAuth(req);
  if (auth) return auth;

  const supabase = createAdminClient();

  try {
    // Simply invoke the edge function which handles the bulk of the logic
    const { data, error } = await supabase.functions.invoke('sync_orders');

    if (error) {
      console.error('Failed to invoke sync_orders edge function:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Sync triggered successfully',
      data 
    });
  } catch (err: any) {
    console.error('Unexpected error in sync-orders cron:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
