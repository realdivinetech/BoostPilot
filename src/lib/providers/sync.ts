import { createAdminClient } from '@/lib/supabase/admin'
import { listServices, getBalance } from './adapters'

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
