import { SupabaseClient } from '@supabase/supabase-js';

export async function getOrCreateUser(supabase: SupabaseClient, telegramUser: any) {
  const { data: dbUser, error } = await supabase
    .from('users')
    .select('*')
    .eq('telegram_id', telegramUser.id)
    .single();

  if (error || !dbUser) {
    let referredBy = null;
    
    // Handle referral if start_param exists
    if (telegramUser.start_param) {
      const { data: referrer } = await supabase
        .from('users')
        .select('id')
        .eq('referral_code', telegramUser.start_param)
        .maybeSingle();
      
      if (referrer) {
        referredBy = referrer.id;
      }
    }

    const { data: newUser, error: createError } = await supabase
      .from('users')
      .insert({
        telegram_id: telegramUser.id,
        username: telegramUser.username || '',
        first_name: telegramUser.first_name || '',
        last_name: telegramUser.last_name || '',
        photo_url: telegramUser.photo_url || '',
        last_seen: new Date().toISOString(),
        referral_code: telegramUser.id.toString(), // Use TG ID as referral code
        referred_by: referredBy,
        currency: 'USD',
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
  // Ensure existing users have a referral_code if they don't yet
  const updates: any = { 
    last_seen: new Date().toISOString(),
    photo_url: telegramUser.photo_url || dbUser.photo_url,
    username: telegramUser.username || dbUser.username,
    first_name: telegramUser.first_name || dbUser.first_name,
    last_name: telegramUser.last_name || dbUser.last_name,
  };

  if (!dbUser.referral_code) {
    updates.referral_code = dbUser.telegram_id.toString();
  }

  // Allow setting referred_by for existing users if they don't have one yet
  if (!dbUser.referred_by && telegramUser.start_param) {
    const { data: referrer } = await supabase
      .from('users')
      .select('id')
      .eq('referral_code', telegramUser.start_param)
      .maybeSingle();
    
    if (referrer && referrer.id !== dbUser.id) {
      updates.referred_by = referrer.id;
    }
  }

  const { data: updatedUser, error: updateError } = await supabase
    .from('users')
    .update(updates)
    .eq('id', dbUser.id)
    .select()
    .single();

  if (updateError || !updatedUser) {
    return {
      ...dbUser,
      ...updates
    };
  }

  return updatedUser;
}
