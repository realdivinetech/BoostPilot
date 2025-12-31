import { NextRequest, NextResponse } from 'next/server';
import { verifyTelegramInitData } from '@/lib/telegram';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET(req: NextRequest) {
  const initData = req.headers.get('x-telegram-init-data');
  if (!initData) {
    return NextResponse.json({ error: 'Missing initData' }, { status: 401 });
  }

  const user = verifyTelegramInitData(initData, process.env.BOT_TOKEN!);
  if (!user) {
    return NextResponse.json({ error: 'Invalid initData' }, { status: 403 });
  }

  const supabase = createAdminClient();
  let { data: dbUser, error } = await supabase
    .from('users')
    .select('*')
    .eq('telegram_id', user.id)
    .single();

  if (error || !dbUser) {
    // Auto-sync/create user if they don't exist yet (e.g. first time launching Mini App)
    const { data: newUser, error: createError } = await supabase
      .from('users')
      .insert({
        telegram_id: user.id,
        username: user.username || '',
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        photo_url: user.photo_url || '',
        last_seen: new Date().toISOString(),
      })
      .select()
      .single();

    if (createError) {
      console.error('Failed to auto-create user:', createError);
      return NextResponse.json({ error: 'User not found and could not be created' }, { status: 404 });
    }
    dbUser = newUser;
  } else {
    // Update last_seen and photo_url if changed
    await supabase
      .from('users')
      .update({ 
        last_seen: new Date().toISOString(),
        photo_url: user.photo_url || dbUser.photo_url,
        username: user.username || dbUser.username,
        first_name: user.first_name || dbUser.first_name,
        last_name: user.last_name || dbUser.last_name,
      })
      .eq('id', dbUser.id);
    
    // Refresh dbUser with updated info
    dbUser.photo_url = user.photo_url || dbUser.photo_url;
    dbUser.username = user.username || dbUser.username;
    dbUser.first_name = user.first_name || dbUser.first_name;
    dbUser.last_name = user.last_name || dbUser.last_name;
  }

  return NextResponse.json(dbUser);
}
