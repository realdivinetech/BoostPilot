import { createAdminClient } from '@/utils/supabase/admin';
import { validateTelegramInitData, parseTelegramInitData } from '@/lib/telegram';
import { NextResponse } from 'next/server';

export async function GET(req: Request) {
  const initData = req.headers.get('x-telegram-init-data');
  if (!initData || !validateTelegramInitData(initData)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const telegramData = parseTelegramInitData(initData);
  const telegramId = telegramData.user?.id;

  if (!telegramId) {
    return NextResponse.json({ error: 'Invalid telegram data' }, { status: 400 });
  }

  const supabase = createAdminClient();
  
  // Get internal user id
  const { data: user } = await supabase
    .from('users')
    .select('id')
    .eq('telegram_id', telegramId)
    .single();

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  const { data: tickets, error } = await supabase
    .from('tickets')
    .select('*, ticket_messages(*)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(tickets);
}

export async function POST(req: Request) {
  const initData = req.headers.get('x-telegram-init-data');
  if (!initData || !validateTelegramInitData(initData)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const telegramData = parseTelegramInitData(initData);
  const telegramId = telegramData.user?.id;

  if (!telegramId) {
    return NextResponse.json({ error: 'Invalid telegram data' }, { status: 400 });
  }

  const body = await req.json();
  const { subject, message, category } = body;

  if (!subject || !message) {
    return NextResponse.json({ error: 'Subject and message are required' }, { status: 400 });
  }

  const supabase = createAdminClient();
  
  // Get internal user id
  const { data: user } = await supabase
    .from('users')
    .select('id')
    .eq('telegram_id', telegramId)
    .single();

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Create ticket
  const { data: ticket, error: ticketError } = await supabase
    .from('tickets')
    .insert({
      user_id: user.id,
      subject,
      category: category || 'general',
      status: 'open'
    })
    .select()
    .single();

  if (ticketError) {
    return NextResponse.json({ error: ticketError.message }, { status: 500 });
  }

  // Create first message
  const { error: msgError } = await supabase
    .from('ticket_messages')
    .insert({
      ticket_id: ticket.id,
      sender: 'user',
      message
    });

  if (msgError) {
    return NextResponse.json({ error: msgError.message }, { status: 500 });
  }

  return NextResponse.json(ticket);
}
