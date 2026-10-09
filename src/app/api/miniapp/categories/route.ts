import { NextRequest, NextResponse } from 'next/server';

import { requireAppAuth } from '@/lib/app-auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAppAuth(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  

  const { data: categories, error } = await adminSupabase
    .from('categories')
    .select('*, platforms:platform_id(*)')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (error) {
    console.error('Database error fetching categories:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(categories, {
    headers: {
      'Cache-Control': 'no-store, max-age=0, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    }
  });
}
