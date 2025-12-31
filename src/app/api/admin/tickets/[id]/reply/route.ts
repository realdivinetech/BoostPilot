import { createClient } from '@/utils/supabase/server';
import { getAdminContext, canAccess } from '@/utils/auth';
import { NextResponse } from 'next/server';

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const { role, user } = await getAdminContext();

  if (!user || !canAccess(role, 'tickets')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { message, status } = await req.json();

  if (!message) {
    return NextResponse.json({ error: 'Message is required' }, { status: 400 });
  }

  const supabase = createClient();

  // Add message
  const { error: msgError } = await supabase
    .from('ticket_messages')
    .insert({
      ticket_id: id,
      sender: 'admin',
      message
    });

  if (msgError) {
    return NextResponse.json({ error: msgError.message }, { status: 500 });
  }

  // Update ticket status if provided
  if (status) {
    const { error: ticketError } = await supabase
      .from('tickets')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id);

    if (ticketError) {
      console.error('Error updating ticket status:', ticketError);
    }
  }

  return NextResponse.json({ success: true });
}
