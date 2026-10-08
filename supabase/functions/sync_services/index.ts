import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

async function tryJson(res: Response) {
  try {
    return await res.json()
  } catch {
    const text = await res.text()
    try {
      return JSON.parse(text)
    } catch {
      return { raw: text }
    }
  }
}

function mapService(raw: any) {
  const id = String(raw?.service ?? raw?.id ?? raw?.service_id ?? raw?.sid ?? '').trim()
  const name = String(raw?.name ?? raw?.service_name ?? raw?.title ?? '').trim()
  const category = String(raw?.category ?? raw?.group ?? '').trim()
  const rate = Number(raw?.rate ?? raw?.price ?? raw?.cost_per_1000 ?? raw?.cost ?? 0)
  const min = Number(raw?.min ?? raw?.min_qty ?? raw?.minimum ?? 0)
  const max = Number(raw?.max ?? raw?.max_qty ?? raw?.maximum ?? 0)
  const description = String(raw?.desc ?? raw?.description ?? raw?.details ?? '').trim()
  const delivery_time = String(raw?.time ?? raw?.eta ?? raw?.delivery ?? raw?.delivery_time ?? '').trim()
  const refill = Boolean(raw?.refill === true || raw?.refill === 'true' || raw?.can_refill === true || raw?.can_refill === 'true')
  const cancel = Boolean(raw?.cancel === true || raw?.cancel === 'true' || raw?.can_cancel === true || raw?.can_cancel === 'true')
  
  if (!id || !name) return null
  return {
    provider_service_id: id,
    name,
    category,
    rate_per_1000_base: Number(rate) || 0,
    min_qty: Number(min) || 0,
    max_qty: Number(max) || 0,
    description: description || undefined,
    delivery_time: delivery_time || undefined,
    has_refill: refill,
    has_cancel: cancel,
  }
}

async function listServices(apiUrl: string, apiKey: string) {
  const body = new URLSearchParams()
  body.append('key', apiKey)
  body.append('action', 'services')
  const results: any[] = []
  
  try {
    const res = await fetch(apiUrl, { method: 'POST', body })
    const data = await tryJson(res)
    const arr = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : Array.isArray(data?.services) ? data.services : []
    for (const item of arr) {
      const mapped = mapService(item)
      if (mapped) results.push(mapped)
    }
    if (results.length > 0) return results
  } catch (e) {
    console.error(`Error fetching services (POST) from ${apiUrl}:`, e)
  }

  // Fallback: Try /services endpoint or GET
  try {
    const u = new URL(apiUrl)
    if (!u.pathname.endsWith('/services')) {
        u.pathname += u.pathname.endsWith('/') ? 'services' : '/services'
    }
    u.searchParams.set('key', apiKey)
    const res = await fetch(u.toString(), { method: 'GET' })
    const data = await tryJson(res)
    const arr = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : Array.isArray(data?.services) ? data.services : []
    for (const item of arr) {
      const mapped = mapService(item)
      if (mapped) results.push(mapped)
    }
  } catch (e) {
    console.error(`Error fetching services (Fallback/GET) from ${apiUrl}:`, e)
  }
  
  return results
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // This function reads provider API credentials and rewrites the service
  // catalog — do not let it be called anonymously. The gateway cannot be relied
  // on for this, so require the service-role bearer, which is exactly what the
  // pg_cron scheduler sends.
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const authorization = req.headers.get('authorization') ?? '';
  if (
    serviceRoleKey.length === 0 ||
    authorization !== `Bearer ${serviceRoleKey}`
  ) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // 1. Fetch all providers
    const { data: providers, error: provError } = await supabaseClient
      .from('providers')
      .select('id, name, api_url, api_key')

    if (provError) throw provError
    if (!providers || providers.length === 0) {
      return new Response(JSON.stringify({ message: 'No providers found' }), { headers: corsHeaders })
    }

    let totalUpdated = 0

    for (const provider of providers) {
      try {
        console.log(`Syncing provider: ${provider.name}`)
        const services = await listServices(provider.api_url, provider.api_key)
        
        if (!services || services.length === 0) continue

        // Fetch existing services for this provider to get our local IDs
        const { data: existingServices } = await supabaseClient
          .from('services')
          .select('id, provider_service_id, is_price_locked')
          .eq('provider_id', provider.id)

        if (!existingServices || existingServices.length === 0) continue

        const existingMap = new Map(existingServices.map(s => [s.provider_service_id, s]))
        
        const updates = services
          .filter(s => existingMap.has(s.provider_service_id))
          .map(s => {
            const local = existingMap.get(s.provider_service_id)
            return {
              id: local.id,
              provider_id: provider.id,
              provider_service_id: s.provider_service_id,
              name: s.name,
              category: s.category,
              // Only update rate if NOT locked
              ...(local.is_price_locked ? {} : { rate_per_1000_base: s.rate_per_1000_base }),
              min_qty: s.min_qty,
              max_qty: s.max_qty,
              description: s.description || null,
              eta_hint: s.delivery_time || null,
              updated_at: new Date().toISOString(),
            }
          })

        if (updates.length === 0) continue

        // Bulk upsert updates
        const { error: upErr } = await supabaseClient
          .from('services')
          .upsert(updates)

        if (upErr) {
          console.error(`Failed to update services for ${provider.name}:`, upErr)
        } else {
          totalUpdated += updates.length
          console.log(`Updated ${updates.length} services for ${provider.name}`)
        }
      } catch (err) {
        console.error(`Error syncing provider ${provider.name}:`, err)
      }
    }

    return new Response(JSON.stringify({ 
      success: true, 
      updated: totalUpdated,
      providers: providers.length
    }), { 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    })

  } catch (error: any) {
    console.error('Sync error:', error)
    return new Response(JSON.stringify({ error: error.message }), { 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500 
    })
  }
})
