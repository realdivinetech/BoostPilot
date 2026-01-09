import { createAdminClient } from '@/lib/supabase/admin'
import { listServices, getBalance } from './adapters'

export async function findOrCreatePlatformAndCategory(serviceName: string, categoryName: string) {
  const admin = createAdminClient();
  
  // 1. Try to find platform from name
  const platforms = ['Instagram', 'Facebook', 'Twitter', 'X', 'TikTok', 'YouTube', 'Telegram', 'Spotify', 'LinkedIn', 'Snapchat', 'Discord', 'Twitch', 'Threads'];
  let platformName = platforms.find(p => 
    serviceName.toLowerCase().includes(p.toLowerCase()) || 
    categoryName.toLowerCase().includes(p.toLowerCase())
  ) || 'Other';

  if (platformName === 'X') platformName = 'Twitter';

  // Get or create platform
  let { data: platform } = await admin
    .from('platforms')
    .select('id')
    .eq('name', platformName)
    .maybeSingle();

  if (!platform) {
    const { data: newPlatform } = await admin
      .from('platforms')
      .insert({ name: platformName, is_active: true })
      .select('id')
      .single();
    platform = newPlatform;
  }

  // Get or create category
  let { data: category } = await admin
    .from('categories')
    .select('id')
    .eq('name', categoryName)
    .eq('platform_id', platform?.id)
    .maybeSingle();

  if (!category && platform) {
    const { data: newCategory } = await admin
      .from('categories')
      .insert({ 
        name: categoryName, 
        platform_id: platform.id,
        is_active: true,
        sort_order: 0,
        markup_pct: 0
      })
      .select('id')
      .single();
    category = newCategory;
  }

  return { platformId: platform?.id, categoryId: category?.id };
}

export async function importProviderServices(providerId: number, serviceIds: string[], autoCreateCategories: boolean = true) {
  const admin = createAdminClient();
  
  const { data: prov, error } = await admin
    .from('providers')
    .select('id,name,api_url,api_key')
    .eq('id', providerId)
    .maybeSingle();
    
  if (error || !prov) throw new Error('Provider not found');

  const allServices = await listServices(prov as any);
  if (!allServices || allServices.length === 0) return 0;

  const selectedServices = allServices.filter(s => serviceIds.includes(s.provider_service_id));
  
  // Get existing services for this provider to determine if we should update or insert
  const { data: existingServices } = await admin
    .from('services')
    .select('id, provider_service_id')
    .eq('provider_id', providerId);

  const existingMap = new Map(existingServices?.map(s => [s.provider_service_id, s.id]) || []);
  
  // Cache for platforms and categories to avoid redundant DB calls
  const platformCache = new Map<string, number>();
  const categoryCache = new Map<string, number>();

  let importedCount = 0;
  for (const s of selectedServices) {
    try {
      // 1. Find or create platform and category with local caching
      let platformId: number | undefined;
      let categoryId: number | undefined;

      // Simple heuristic for platform name from service/category
      const platforms = ['Instagram', 'Facebook', 'Twitter', 'X', 'TikTok', 'YouTube', 'Telegram', 'Spotify', 'LinkedIn', 'Snapchat', 'Discord', 'Twitch', 'Threads'];
      let platformName = platforms.find(p => 
        s.name.toLowerCase().includes(p.toLowerCase()) || 
        s.category.toLowerCase().includes(p.toLowerCase())
      ) || 'Other';
      if (platformName === 'X') platformName = 'Twitter';

      // Check cache first
      if (platformCache.has(platformName)) {
        platformId = platformCache.get(platformName);
      } else {
        const { data: p } = await admin.from('platforms').select('id').eq('name', platformName).maybeSingle();
        if (p) {
          platformId = p.id;
        } else if (autoCreateCategories) {
          const { data: newP } = await admin.from('platforms').insert({ name: platformName, is_active: true }).select('id').single();
          platformId = newP?.id;
        }
        if (platformId) platformCache.set(platformName, platformId);
      }

      const catKey = `${platformId}|${s.category}`;
      if (categoryCache.has(catKey)) {
        categoryId = categoryCache.get(catKey);
      } else if (platformId) {
        const { data: c } = await admin.from('categories').select('id').eq('name', s.category).eq('platform_id', platformId).maybeSingle();
        if (c) {
          categoryId = c.id;
        } else if (autoCreateCategories) {
          const { data: newC } = await admin.from('categories').insert({ 
            name: s.category, 
            platform_id: platformId,
            is_active: true,
            sort_order: 0,
            markup_pct: 0
          }).select('id').single();
          categoryId = newC?.id;
        }
        if (categoryId) categoryCache.set(catKey, categoryId);
      }

      const serviceData: any = {
        name: s.name,
        category_id: categoryId || null,
        platform_id: platformId || null,
        provider_id: prov.id,
        provider_service_id: s.provider_service_id,
        rate_per_1000_base: s.rate_per_1000_base,
        min_qty: s.min_qty,
        max_qty: s.max_qty,
        type: s.type || 'Default',
        description: s.description || null,
        is_active: true,
        updated_at: new Date().toISOString()
      };

      const existingId = existingMap.get(s.provider_service_id);
      
      let res;
      if (existingId) {
        res = await admin.from('services').update(serviceData).eq('id', existingId);
      } else {
        serviceData.markup_pct = 0;
        serviceData.is_price_locked = false;
        res = await admin.from('services').insert(serviceData);
      }

      if (!res.error) importedCount++;
    } catch (e) {
      console.error(`Error importing service ${s.name}:`, e);
    }
  }

  return importedCount;
}

export async function syncProviderServices(providerId: number, force: boolean = false) {
  const admin = createAdminClient()
  
  const { data: prov, error } = await admin
    .from('providers')
    .select('id,name,api_url,api_key')
    .eq('id', providerId)
    .maybeSingle()
    
  if (error || !prov) {
    throw new Error('Provider not found')
  }

  const services = await listServices(prov as any)
  if (!services || services.length === 0) return 0

  // 1. Fetch all existing provider_service_ids for this provider
  const { data: existingServices } = await admin
    .from('services')
    .select('id, provider_service_id, is_price_locked')
    .eq('provider_id', prov.id)

  if (!existingServices) return 0

  const existingMap = new Map(existingServices.map(s => [s.provider_service_id, s]))
  
  // 2. Filter fetched services to only include those that exist in our system
  const updates = services
    .filter(s => existingMap.has(s.provider_service_id))
    .map(s => {
      const local = existingMap.get(s.provider_service_id)
      const shouldUpdatePrice = force || !local.is_price_locked;
      
      return {
        id: local.id,
        name: s.name,
        category: s.category,
        // Update rate if forced OR not locked
        ...(shouldUpdatePrice ? { rate_per_1000_base: s.rate_per_1000_base } : {}),
        // If we are forcing a sync, we unlock the price as requested
        ...(force ? { is_price_locked: false } : {}),
        min_qty: s.min_qty,
        max_qty: s.max_qty,
        description: s.description || null,
        eta_hint: s.delivery_time || null,
        updated_at: new Date().toISOString(),
      }
    })

  if (updates.length === 0) return 0

  // 3. Perform bulk upsert
  const { error: upErr } = await admin
    .from('services')
    .upsert(updates)

  if (upErr) {
    console.error(`Failed to bulk update services for provider ${prov.name}:`, upErr)
    throw upErr
  }

  return updates.length
}

export async function syncProviderBalance(providerId: number) {
  const admin = createAdminClient()
  
  const { data: prov, error } = await admin
    .from('providers')
    .select('id,name,api_url,api_key')
    .eq('id', providerId)
    .maybeSingle()
    
  if (error || !prov) {
    throw new Error('Provider not found')
  }

  try {
    const balanceData = await getBalance(prov as any)
    
    // Update provider table with latest balance
    const { error: upErr } = await admin
      .from('providers')
      .update({
        balance: balanceData.balance,
        balance_currency: balanceData.currency,
        updated_at: new Date().toISOString()
      })
      .eq('id', prov.id)

    if (upErr) {
      console.error(`Failed to update balance for provider ${prov.name}:`, upErr)
    }

    // Log to provider_balances table for history
    await admin.from('provider_balances').insert({
      provider_id: prov.id,
      balance: balanceData.balance,
      currency: balanceData.currency
    })

    return balanceData
  } catch (err) {
    console.error(`Failed to fetch balance for provider ${prov.name}:`, err)
    throw err
  }
}
