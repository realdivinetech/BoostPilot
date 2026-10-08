import { createAdminClient } from '@/lib/supabase/admin'
import { listServices, getBalance } from './adapters'

export interface PlatformCategoryCache {
  platforms: Map<string, number>;
  categories: Map<string, number>;
}

export async function findOrCreatePlatformAndCategory(serviceName: string, categoryName: string, cache?: PlatformCategoryCache) {
  const admin = createAdminClient();

  const platforms = ['Instagram', 'Facebook', 'Twitter', 'X', 'TikTok', 'YouTube', 'Telegram', 'Spotify', 'LinkedIn', 'Snapchat', 'Discord', 'Twitch', 'Threads'];
  let platformName = platforms.find(p =>
    serviceName.toLowerCase().includes(p.toLowerCase()) ||
    categoryName.toLowerCase().includes(p.toLowerCase())
  ) || 'Other';

  if (platformName === 'X') platformName = 'Twitter';

  const platformKey = platformName.toLowerCase();
  const categoryKey = `${platformKey}|${categoryName.toLowerCase()}`;

  // Resolved entirely from cache: skip both queries.
  const cachedPlatformId = cache?.platforms.get(platformKey);
  if (cachedPlatformId !== undefined && cache?.categories.has(categoryKey)) {
    return { platformId: cachedPlatformId, categoryId: cache.categories.get(categoryKey) };
  }

  // Get or create platform
  let platformId = cachedPlatformId;
  if (platformId === undefined) {
    const { data: platform } = await admin
      .from('platforms')
      .select('id')
      .eq('name', platformName)
      .maybeSingle();

    if (platform) {
      platformId = platform.id;
    } else {
      const { data: newPlatform } = await admin
        .from('platforms')
        .insert({ name: platformName, is_active: true })
        .select('id')
        .single();
      platformId = newPlatform?.id;
    }
    if (platformId !== undefined) cache?.platforms.set(platformKey, platformId);
  }

  // Get or create category
  let categoryId = platformId !== undefined ? cache?.categories.get(categoryKey) : undefined;
  if (categoryId === undefined && platformId !== undefined) {
    const { data: category } = await admin
      .from('categories')
      .select('id')
      .eq('name', categoryName)
      .eq('platform_id', platformId)
      .maybeSingle();

    if (category) {
      categoryId = category.id;
    } else {
      const { data: newCategory } = await admin
        .from('categories')
        .insert({
          name: categoryName,
          platform_id: platformId,
          is_active: true,
          sort_order: 0,
          markup_pct: 0
        })
        .select('id')
        .single();
      categoryId = newCategory?.id;
    }
    if (categoryId !== undefined) cache?.categories.set(categoryKey, categoryId);
  }

  return { platformId, categoryId };
}

export async function importProviderServices(
  providerId: number, 
  serviceIds: string[], 
  autoCreateCategories: boolean = true,
  targetPlatformId?: number
) {
  const admin = createAdminClient();
  
  const { data: prov, error } = await admin
    .from('providers')
    .select('id,name,api_url,api_key')
    .eq('id', providerId)
    .maybeSingle();
    
  if (error) {
    console.error(`Database error finding provider ${providerId}:`, error)
    throw new Error(`Database error: ${error.message}`)
  }

  if (!prov) {
    console.error(`Provider with ID ${providerId} not found in database`)
    throw new Error(`Provider not found (ID: ${providerId})`)
  }

  const allServices = await listServices(prov as any);
  if (!allServices || allServices.length === 0) return 0;

  const selectedServices = allServices.filter(s => serviceIds.includes(s.provider_service_id));
  
  // Get existing services for this provider (price-lock + active state are
  // needed so a re-import doesn't undo admin decisions)
  const { data: existingServices } = await admin
    .from('services')
    .select('id, provider_service_id, is_price_locked, is_active')
    .eq('provider_id', providerId);

  const existingMap = new Map(existingServices?.map(s => [s.provider_service_id, s]) || []);
  
  // Fetch all platforms and categories to populate cache
  const { data: allPlatforms } = await admin.from('platforms').select('id, name');
  const { data: allCategories } = await admin.from('categories').select('id, name, platform_id');

  const platformCache = new Map<string, number>(allPlatforms?.map(p => [p.name.toLowerCase(), p.id]) || []);
  const categoryCache = new Map<string, number>(allCategories?.map(c => [`${c.platform_id}|${c.name.toLowerCase()}`, c.id]) || []);

  let importedCount = 0;
  const platformsToCreate = new Set<string>();
  const categoriesToCreate = new Map<string, { name: string, platformName: string, platformId?: number }>();

  // Helper for platform detection
  const detectPlatform = (sName: string, cName: string) => {
    if (targetPlatformId) {
      const platform = allPlatforms?.find(p => p.id === targetPlatformId);
      return platform?.name || 'Other';
    }

    const platforms = [
      { name: 'Instagram', keywords: ['instagram', 'ig ', 'ig-', 'ins '] },
      { name: 'TikTok', keywords: ['tiktok', 'tk ', 'tk-', 'tt ', 'tt-'] },
      { name: 'YouTube', keywords: ['youtube', 'yt ', 'yt-'] },
      { name: 'Telegram', keywords: ['telegram', 'tg ', 'tg-'] },
      { name: 'Facebook', keywords: ['facebook', 'fb ', 'fb-', 'faceboook'] },
      { name: 'Twitch', keywords: ['twitch', 'twc'] },
      { name: 'Twitter', keywords: ['twitter', ' x ', ' x-', 'tw ', 'twt'] },
      { name: 'Spotify', keywords: ['spotify', 'sp '] },
      { name: 'LinkedIn', keywords: ['linkedin', 'li ', 'li-'] },
      { name: 'Snapchat', keywords: ['snapchat', 'sc ', 'sc-'] },
      { name: 'Discord', keywords: ['discord', 'dc ', 'dc-'] },
      { name: 'Threads', keywords: ['threads', 'th '] }
    ];

    const combined = (sName + ' ' + cName).toLowerCase();
    
    // First try exact keyword matches
    for (const p of platforms) {
      if (p.keywords.some(k => combined.includes(k))) {
        return p.name;
      }
    }

    // Fallback to simple name match if still not found
    const simplePlatforms = ['Instagram', 'Facebook', 'Twitter', 'TikTok', 'YouTube', 'Telegram', 'Spotify', 'LinkedIn', 'Snapchat', 'Discord', 'Twitch', 'Threads'];
    const found = simplePlatforms.find(p => combined.includes(p.toLowerCase()));
    
    return found || 'Other';
  };

  // First pass: identify missing platforms
  for (const s of selectedServices) {
    if (targetPlatformId) continue; // No need to create if we have a target

    const platformName = detectPlatform(s.name, s.category);
    if (!platformCache.has(platformName.toLowerCase())) {
      platformsToCreate.add(platformName);
    }
  }

  // Create missing platforms
  if (autoCreateCategories && platformsToCreate.size > 0) {
    for (const pName of Array.from(platformsToCreate)) {
      const { data: newP } = await admin.from('platforms').insert({ name: pName, is_active: true }).select('id').single();
      if (newP) platformCache.set(pName.toLowerCase(), newP.id);
    }
  }

  // Second pass: identify missing categories
  for (const s of selectedServices) {
    const platformName = detectPlatform(s.name, s.category);
    const platformId = targetPlatformId || platformCache.get(platformName.toLowerCase());
    
    if (platformId) {
      const catKey = `${platformId}|${s.category.toLowerCase()}`;
      if (!categoryCache.has(catKey)) {
        categoriesToCreate.set(catKey, { name: s.category, platformName, platformId });
      }
    }
  }

  // Create missing categories
  if (autoCreateCategories && categoriesToCreate.size > 0) {
    for (const [key, catInfo] of Array.from(categoriesToCreate.entries())) {
      const platformId = catInfo.platformId || platformCache.get(catInfo.platformName.toLowerCase());
      if (platformId) {
        const { data: newC } = await admin.from('categories').insert({ 
          name: catInfo.name, 
          platform_id: platformId,
          is_active: true,
          sort_order: 0,
          markup_pct: 0
        }).select('id').single();
        if (newC) categoryCache.set(key, newC.id);
      }
    }
  }

  // Final pass: import services.
  // Collected first, then written in one bulk upsert (provider_id, provider_service_id
  // is NOT NULL + UNIQUE) so a 500-service import is 1 round trip instead of 500.
  const writes: any[] = [];
  for (const s of selectedServices) {
    try {
      const platformName = detectPlatform(s.name, s.category);
      const platformId = targetPlatformId || platformCache.get(platformName.toLowerCase());
      
      let categoryId: number | undefined;
      if (platformId) {
        categoryId = categoryCache.get(`${platformId}|${s.category.toLowerCase()}`);
      }

      const serviceData: any = {
        name: s.name,
        category: s.category,
        category_id: categoryId || null,
        platform_id: platformId || null,
        provider_id: prov.id,
        provider_service_id: s.provider_service_id,
        rate_per_1000_base: s.rate_per_1000_base,
        min_qty: s.min_qty,
        max_qty: s.max_qty,
        type: s.type || 'Default',
        description: s.description || null,
        has_refill: s.refill || false,
        has_cancel: s.cancel || false,
        is_active: true,
        updated_at: new Date().toISOString()
      };

      const existing = existingMap.get(s.provider_service_id);
      if (!existing) {
        serviceData.markup_pct = 0;
        serviceData.is_price_locked = false;
      } else {
        // Re-import must not undo admin decisions: keep the current
        // active/inactive state and, when the price is locked, the edited base rate.
        serviceData.is_active = existing.is_active ?? true;
        if (existing.is_price_locked) {
          delete serviceData.rate_per_1000_base;
        }
      }

      writes.push(serviceData);
    } catch (e) {
      console.error(`Exception importing service ${s.name}:`, e);
    }
  }

  if (writes.length > 0) {
    const { error: bulkErr } = await admin
      .from('services')
      .upsert(writes, {
        onConflict: 'provider_id,provider_service_id',
        ignoreDuplicates: false
      });

    if (bulkErr) {
      // One bad row would otherwise sink the whole batch; retry row by row so a
      // partial import still lands.
      console.error(`Bulk import failed for provider ${prov.name}, retrying row by row:`, bulkErr);
      for (const row of writes) {
        const { error } = await admin
          .from('services')
          .upsert(row, {
            onConflict: 'provider_id,provider_service_id',
            ignoreDuplicates: false
          });
        if (error) {
          console.error(`Error importing service ${row.name}:`, error);
        } else {
          importedCount++;
        }
      }
    } else {
      importedCount = writes.length;
    }
  }


  console.log(`[Sync] Finished importing ${importedCount}/${selectedServices.length} services for provider ${prov.name}`);
  return importedCount;
}

export async function syncProviderServices(providerId: number, force: boolean = false) {
  const admin = createAdminClient()
  
  const { data: prov, error } = await admin
    .from('providers')
    .select('id,name,api_url,api_key')
    .eq('id', providerId)
    .maybeSingle()
    
  if (error) {
    console.error(`Database error finding provider ${providerId}:`, error)
    throw new Error(`Database error: ${error.message}`)
  }

  if (!prov) {
    console.error(`Provider with ID ${providerId} not found in database`)
    throw new Error(`Provider not found (ID: ${providerId})`)
  }

  const services = await listServices(prov as any)
  if (!services || services.length === 0) return { updated: 0, inserted: 0 }

  // 1. Fetch all existing provider_service_ids for this provider
  const { data: existingServices } = await admin
    .from('services')
    .select('id, provider_service_id, is_price_locked')
    .eq('provider_id', prov.id)

  if (!existingServices) return { updated: 0, inserted: 0 }

  const existingMap = new Map(existingServices.map(s => [s.provider_service_id, s]))
  
  // 2. Identify services to update and services to insert
  const updates: any[] = []
  const newServices: any[] = []
  
  // Cache for platforms and categories to avoid redundant DB calls
  const _platformCache = new Map<string, number>();
  const _categoryCache = new Map<string, number>();

  for (const s of services) {
    const local = existingMap.get(s.provider_service_id)
    
    if (local) {
      // Update existing service
      const shouldUpdatePrice = force || !local.is_price_locked;
      updates.push({
        id: local.id,
        provider_id: prov.id,
        provider_service_id: s.provider_service_id,
        name: s.name,
        category: s.category,
        ...(shouldUpdatePrice ? { rate_per_1000_base: s.rate_per_1000_base } : {}),
        ...(force ? { is_price_locked: false } : {}),
        min_qty: s.min_qty,
        max_qty: s.max_qty,
        description: s.description || null,
        eta_hint: s.delivery_time || null,
        updated_at: new Date().toISOString(),
      })
    } else {
      // Prepare new service for insertion
      newServices.push(s)
    }
  }

  // 3. Process new services if any
  const insertions: any[] = []
  if (newServices.length > 0) {
    console.log(`[Sync] Found ${newServices.length} new services for provider ${prov.name}. Importing...`)
    // Memoised platform/category resolution: without it every new service costs 2-4 queries.
    const pcCache: PlatformCategoryCache = { platforms: new Map(), categories: new Map() };
    for (const s of newServices) {
      try {
        const { platformId, categoryId } = await findOrCreatePlatformAndCategory(s.name, s.category, pcCache);
        insertions.push({
          provider_id: prov.id,
          provider_service_id: s.provider_service_id,
          name: s.name,
          category: s.category,
          platform_id: platformId,
          category_id: categoryId,
          rate_per_1000_base: s.rate_per_1000_base,
          min_qty: s.min_qty,
          max_qty: s.max_qty,
          description: s.description || null,
          eta_hint: s.delivery_time || null,
          is_active: true,
          is_price_locked: false,
          markup_pct: 0,
          updated_at: new Date().toISOString(),
        })
      } catch (err) {
        console.error(`[Sync] Failed to process new service ${s.provider_service_id}:`, err)
      }
    }
  }

  const allWork = [...updates, ...insertions]
  if (allWork.length === 0) return { updated: 0, inserted: 0 }

  // 4. Perform bulk upsert
  const { error: upErr } = await admin
    .from('services')
    .upsert(allWork, { 
      onConflict: 'provider_id,provider_service_id',
      ignoreDuplicates: false 
    })

  if (upErr) {
    console.error(`Failed to bulk update/insert services for provider ${prov.name}:`, upErr)
    throw upErr
  }

  // Update provider's last sync time
  await admin
    .from('providers')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', prov.id)

  return {
    updated: updates.length,
    inserted: insertions.length
  }
}

export async function syncProviderBalance(providerId: number) {
  const admin = createAdminClient()
  
  const { data: prov, error } = await admin
    .from('providers')
    .select('id,name,api_url,api_key')
    .eq('id', providerId)
    .maybeSingle()
    
  if (error) {
    console.error(`Database error finding provider ${providerId}:`, error)
    throw new Error(`Database error: ${error.message}`)
  }

  if (!prov) {
    console.error(`Provider with ID ${providerId} not found in database`)
    throw new Error(`Provider not found (ID: ${providerId})`)
  }

  try {
    const balanceData = await getBalance(prov as any)
    if (!balanceData) {
      console.error(`No balance data returned for provider ${prov.name}`)
      return null
    }
    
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

/**
 * Automatically syncs providers that haven't been updated recently.
 * This is designed to be called from a background process or a high-traffic endpoint.
 * @param force If true, syncs even if updated recently
 * @param intervalMinutes How often to sync (default 60 mins)
 */
const AUTO_SYNC_MIN_GAP_MS = 60_000;
let autoSyncInFlight: Promise<void> | null = null;
let autoSyncLastStartedAt = 0;

export async function syncAllProvidersIfNeeded(force = false, intervalMinutes = 60) {
  // /api/miniapp/init and /api/miniapp/services both fire-and-forget this on every
  // request. Without a guard, N simultaneous requests start N full provider syncs.
  if (autoSyncInFlight) return autoSyncInFlight;
  if (!force && Date.now() - autoSyncLastStartedAt < AUTO_SYNC_MIN_GAP_MS) return;

  autoSyncLastStartedAt = Date.now();
  autoSyncInFlight = runAutoSync(force, intervalMinutes).finally(() => {
    autoSyncInFlight = null;
  });
  return autoSyncInFlight;
}

async function runAutoSync(force: boolean, intervalMinutes: number) {
  const admin = createAdminClient();

  
  // 1. Fetch active providers
  const { data: providers, error } = await admin
    .from('providers')
    .select('id, name, updated_at')
    .eq('status', 'active');

  if (error || !providers || providers.length === 0) return;

  const now = new Date();
  const threshold = new Date(now.getTime() - intervalMinutes * 60 * 1000);

  // 2. Identify providers that need syncing
  const providersToSync = providers.filter(p => {
    if (force) return true;
    if (!p.updated_at) return true;
    try {
      return new Date(p.updated_at) < threshold;
    } catch (e) {
      return true; // Sync if date parsing fails
    }
  });

  if (providersToSync.length === 0) return;

  console.log(`Auto-sync: Syncing ${providersToSync.length} providers (last sync > ${intervalMinutes}m ago)`);
  
  // 3. Sync them (settled ensures one failure doesn't stop others)
  // Note: We don't await this if we want it to be truly "background", 
  // but in Next.js it's safer to await or use waitUntil if available.
  const results = await Promise.allSettled(
    providersToSync.map(async (p) => {
      try {
        await syncProviderServices(p.id);
        await syncProviderBalance(p.id);
        return p.name;
      } catch (err) {
        console.error(`Auto-sync failed for ${p.name}:`, err);
        throw err;
      }
    })
  );

  const succeeded = results.filter(r => r.status === 'fulfilled').length;
  console.log(`Auto-sync: Completed. ${succeeded}/${providersToSync.length} providers synced.`);
}
