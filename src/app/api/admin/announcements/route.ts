
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminContext, canAccess } from '@/lib/auth';

export async function POST(req: Request) {
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'announcements')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { title, content, is_active } = await req.json();
  const adminSupabase = createAdminClient();

  const { data, error } = await adminSupabase
    .from('announcements')
    .insert([{ title, content, is_active }])
    .select();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data[0]);
}

export async function PUT(req: Request) {
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'announcements')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id, title, content, is_active } = await req.json();
  const adminSupabase = createAdminClient();

  const { data, error } = await adminSupabase
    .from('announcements')
    .update({ title, content, is_active })
    .eq('id', id)
    .select();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data[0]);
}

export async function DELETE(req: Request) {
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'announcements')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await req.json();
  const adminSupabase = createAdminClient();

  const { error } = await adminSupabase.from('announcements').delete().eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
