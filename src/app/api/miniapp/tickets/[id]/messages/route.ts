import { createAdminClient } from '@/lib/supabase/admin';
import { getTelegramUser } from '@/lib/telegram';
import { getOrCreateUser } from '@/lib/supabase/user';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const telegramUser = getTelegramUser(req);
  if (!telegramUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const { message } = body;

  if (!message) {
    return NextResponse.json({ error: 'Message is required' }, { status: 400 });
  }

  const supabase = createAdminClient();
  const user = await getOrCreateUser(supabase, telegramUser);

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Verify ticket ownership
  const { data: ticket, error: ticketError } = await supabase
    .from('tickets')
    .select('id, status')
    .eq('id', params.id)
    .eq('user_id', user.id)
    .single();

  if (ticketError || !ticket) {
    return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
  }

  // Add message
  const { data: msg, error: msgError } = await supabase
    .from('ticket_messages')
    .insert({
      ticket_id: ticket.id,
      sender: 'user',
      message
    })
    .select()
    .single();

  if (msgError) {
    return NextResponse.json({ error: msgError.message }, { status: 500 });
  }

  // Update ticket status if it was closed
  if (ticket.status === 'closed') {
    await supabase
      .from('tickets')
      .update({ status: 'open', updated_at: new Date().toISOString() })
      .eq('id', ticket.id);
  } else {
    await supabase
      .from('tickets')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', ticket.id);
  }

  return NextResponse.json(msg);
}
