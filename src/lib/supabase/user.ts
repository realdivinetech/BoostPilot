import { SupabaseClient } from '@supabase/supabase-js';

export async function getOrCreateUser(supabase: SupabaseClient, telegramUser: any) {
  const { data: dbUser, error } = await supabase
    .from('users')
    .select('*')
    .eq('telegram_id', telegramUser.id)
    .single();

  if (error || !dbUser) {
    const { data: newUser, error: createError } = await supabase
      .from('users')
      .insert({
        telegram_id: telegramUser.id,
        username: telegramUser.username || '',
        first_name: telegramUser.first_name || '',
        last_name: telegramUser.last_name || '',
        photo_url: telegramUser.photo_url || '',
        last_seen: new Date().toISOString(),
      })
      .select()
      .single();

    if (createError) {
      console.error('Failed to auto-create user:', createError);
      return null;
    }
    return newUser;
  }

  // Update last_seen and other details if changed
  await supabase
    .from('users')
    .update({ 
      last_seen: new Date().toISOString(),
      photo_url: telegramUser.photo_url || dbUser.photo_url,
      username: telegramUser.username || dbUser.username,
      first_name: telegramUser.first_name || dbUser.first_name,
      last_name: telegramUser.last_name || dbUser.last_name,
    })
    .eq('id', dbUser.id);

  return {
    ...dbUser,
    last_seen: new Date().toISOString(),
    photo_url: telegramUser.photo_url || dbUser.photo_url,
    username: telegramUser.username || dbUser.username,
    first_name: telegramUser.first_name || dbUser.first_name,
    last_name: telegramUser.last_name || dbUser.last_name,
  };
}
