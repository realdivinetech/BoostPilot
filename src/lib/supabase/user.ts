import { SupabaseClient } from '@supabase/supabase-js';

export async function getOrCreateUser(supabase: SupabaseClient, telegramUser: any) {
  if (!telegramUser || !telegramUser.id) {
    console.error('getOrCreateUser: Invalid telegramUser', telegramUser);
    return null;
  }

  console.log('getOrCreateUser: Fetching user for TG ID:', telegramUser.id);
  
  const { data: dbUser, error } = await supabase
    .from('users')
    .select('*')
    .eq('telegram_id', telegramUser.id)
    .maybeSingle(); // Use maybeSingle to avoid 406 if no row found

  if (error) {
    console.error('getOrCreateUser: Error fetching user:', error);
  }

  if (!dbUser) {
    console.log('getOrCreateUser: User not found, creating new user for TG ID:', telegramUser.id);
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
        console.log('getOrCreateUser: Found referrer:', referredBy);
      }
    }

    const newUserObj = {
      telegram_id: telegramUser.id,
      username: telegramUser.username || '',
      first_name: telegramUser.first_name || '',
      last_name: telegramUser.last_name || '',
      photo_url: telegramUser.photo_url || '',
      last_seen: new Date().toISOString(),
      referral_code: telegramUser.id.toString(), // Use TG ID as referral code
      referred_by: referredBy,
      currency: 'USD',
    };

    const { data: newUser, error: createError } = await supabase
      .from('users')
      .insert(newUserObj)
      .select()
      .single();

    if (createError) {
      console.error('getOrCreateUser: Failed to auto-create user:', createError);
      return null;
    }
    
    console.log('getOrCreateUser: Successfully created new user:', newUser.id);
    return newUser;
  }

  console.log('getOrCreateUser: Found existing user:', dbUser.id);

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
