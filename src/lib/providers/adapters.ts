export type ProviderMeta = {
  id: number
  name: string
  api_url: string
  api_key: string
}

export type NormalizedService = {
  provider_service_id: string
  name: string
  category: string
  rate_per_1000_base: number
  min_qty: number
  max_qty: number
  description?: string
  delivery_time?: string
  type?: string
  refill?: boolean
  cancel?: boolean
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

function mapService(raw: any): NormalizedService | null {
  const id =
    String(raw?.service ?? raw?.id ?? raw?.service_id ?? raw?.sid ?? '').trim()
  const name = String(raw?.name ?? raw?.service_name ?? raw?.title ?? '').trim()
  const category = String(raw?.category ?? raw?.group ?? '').trim()
  const type = String(raw?.type ?? raw?.service_type ?? '').trim()
  const rate =
    Number(raw?.rate ?? raw?.price ?? raw?.cost_per_1000 ?? raw?.cost ?? 0)
  const min = Number(raw?.min ?? raw?.min_qty ?? raw?.minimum ?? 0)
  const max = Number(raw?.max ?? raw?.max_qty ?? raw?.maximum ?? 0)
  const description = String(
    raw?.desc ?? raw?.description ?? raw?.details ?? ''
  ).trim()
  const delivery_time = String(
    raw?.time ?? raw?.eta ?? raw?.delivery ?? raw?.delivery_time ?? ''
  ).trim()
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
    type: type || undefined,
    refill,
    cancel,
  }
}

export async function listServices(meta: ProviderMeta): Promise<NormalizedService[]> {
  const url = meta.api_url
  const body = new URLSearchParams()
  body.append('key', meta.api_key)
  body.append('action', 'services')
  const results: NormalizedService[] = []
  try {
    const res = await fetch(url, { method: 'POST', body })
    const data = await tryJson(res)
    const arr = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : Array.isArray(data?.services) ? data.services : []
    for (const item of arr) {
      const mapped = mapService(item)
      if (mapped) results.push(mapped)
    }
    if (results.length > 0) return results
  } catch {}
  try {
    const u = new URL(url)
    u.pathname += u.pathname.endsWith('/') ? 'services' : '/services'
    u.searchParams.set('key', meta.api_key)
    const res = await fetch(u.toString(), { method: 'GET' })
    const data = await tryJson(res)
    const arr = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : Array.isArray(data?.services) ? data.services : []
    for (const item of arr) {
      const mapped = mapService(item)
      if (mapped) results.push(mapped)
    }
  } catch {}
  return results
}

export async function getService(meta: ProviderMeta, serviceId: string): Promise<NormalizedService | null> {
  const url = meta.api_url
  try {
    const body = new URLSearchParams()
    body.append('key', meta.api_key)
    body.append('action', 'services')
    const res = await fetch(url, { method: 'POST', body })
    const data = await tryJson(res)
    const arr = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : Array.isArray(data?.services) ? data.services : []
    const raw = arr.find((it: any) => String(it?.service ?? it?.id ?? it?.service_id ?? '').trim() === String(serviceId).trim())
    if (raw) return mapService(raw)
  } catch {}
  try {
    const u = new URL(url)
    u.pathname += u.pathname.endsWith('/') ? 'services' : '/services'
    u.searchParams.set('key', meta.api_key)
    const res = await fetch(u.toString(), { method: 'GET' })
    const data = await tryJson(res)
    const arr = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : Array.isArray(data?.services) ? data.services : []
    const raw = arr.find((it: any) => String(it?.service ?? it?.id ?? it?.service_id ?? '').trim() === String(serviceId).trim())
    if (raw) return mapService(raw)
  } catch {}
  return null
}

export async function getBalance(meta: ProviderMeta): Promise<{ balance: number; currency?: string } | null> {
  const url = meta.api_url
  const body = new URLSearchParams()
  body.append('key', meta.api_key)
  body.append('action', 'balance')
  try {
    const res = await fetch(url, { method: 'POST', body })
    const data = await tryJson(res)
    const balance = Number(data?.balance ?? data?.funds ?? 0)
    const currency = String(data?.currency ?? 'USD')
    if (!isNaN(balance)) return { balance, currency }
  } catch {}
  try {
    const u = new URL(url)
    u.pathname += u.pathname.endsWith('/') ? 'balance' : '/balance'
    u.searchParams.set('key', meta.api_key)
    const res = await fetch(u.toString(), { method: 'GET' })
    const data = await tryJson(res)
    const balance = Number(data?.balance ?? data?.funds ?? 0)
    const currency = String(data?.currency ?? 'USD')
    if (!isNaN(balance)) return { balance, currency }
  } catch {}
  return null
}

export async function addOrder(meta: ProviderMeta, params: { service: string; link: string; quantity: number; runs?: number; interval?: number }): Promise<{ order: string | number | null; raw: any }> {
  const url = meta.api_url
  const body = new URLSearchParams()
  body.append('key', meta.api_key)
  body.append('action', 'add')
  body.append('service', String(params.service))
  body.append('link', params.link)
  body.append('quantity', String(params.quantity))
  if (params.runs) body.append('runs', String(params.runs))
  if (params.interval) body.append('interval', String(params.interval))
  let data: any = null
  try {
    const res = await fetch(url, { method: 'POST', body })
    data = await tryJson(res)
    const order = data?.order ?? data?.id ?? null
    return { order, raw: data }
  } catch {}
  try {
    const u = new URL(url)
    u.pathname += u.pathname.endsWith('/') ? 'add' : '/add'
    const res = await fetch(u.toString(), { method: 'POST', body })
    data = await tryJson(res)
    const order = data?.order ?? data?.id ?? null
    return { order, raw: data }
  } catch {}
  return { order: null, raw: data }
}

export async function orderStatus(meta: ProviderMeta, orderId: string | number): Promise<any> {
  const url = meta.api_url
  const body = new URLSearchParams()
  body.append('key', meta.api_key)
  body.append('action', 'status')
  body.append('order', String(orderId))
  try {
    const res = await fetch(url, { method: 'POST', body })
    const data = await tryJson(res)
    return data
  } catch {}
  try {
    const u = new URL(url)
    u.pathname += u.pathname.endsWith('/') ? 'status' : '/status'
    const res = await fetch(u.toString(), { method: 'POST', body })
    const data = await tryJson(res)
    return data
  } catch {}
  return { error: 'status_unavailable' }
}

export async function multiOrderStatus(meta: ProviderMeta, orderIds: (string | number)[]): Promise<any> {
  const url = meta.api_url
  const body = new URLSearchParams()
  body.append('key', meta.api_key)
  body.append('action', 'status')
  body.append('orders', orderIds.join(','))
  try {
    const res = await fetch(url, { method: 'POST', body })
    const data = await tryJson(res)
    return data
  } catch {}
  return { error: 'status_unavailable' }
}

export async function cancelOrder(meta: ProviderMeta, orderId: string | number): Promise<any> {
  const url = meta.api_url
  const body = new URLSearchParams()
  body.append('key', meta.api_key)
  body.append('action', 'cancel')
  body.append('order', String(orderId))
  try {
    const res = await fetch(url, { method: 'POST', body })
    const data = await tryJson(res)
    return data
  } catch {}
  try {
    const u = new URL(url)
    u.pathname += u.pathname.endsWith('/') ? 'cancel' : '/cancel'
    const res = await fetch(u.toString(), { method: 'POST', body })
    const data = await tryJson(res)
    return data
  } catch {}
  return { error: 'cancel_unavailable' }
}

export async function refillOrder(meta: ProviderMeta, orderId: string | number): Promise<any> {
  const url = meta.api_url
  const body = new URLSearchParams()
  body.append('key', meta.api_key)
  body.append('action', 'refill')
  body.append('order', String(orderId))
  try {
    const res = await fetch(url, { method: 'POST', body })
    const data = await tryJson(res)
    return data
  } catch {}
  try {
    const u = new URL(url)
    u.pathname += u.pathname.endsWith('/') ? 'refill' : '/refill'
    const res = await fetch(u.toString(), { method: 'POST', body })
    const data = await tryJson(res)
    return data
  } catch {}
  return { error: 'refill_unavailable' }
}

export async function refillStatus(meta: ProviderMeta, refillId: string | number): Promise<any> {
  const url = meta.api_url
  const body = new URLSearchParams()
  body.append('key', meta.api_key)
  body.append('action', 'refill_status')
  body.append('refill', String(refillId))
  try {
    const res = await fetch(url, { method: 'POST', body })
    const data = await tryJson(res)
    return data
  } catch {}
  try {
    const u = new URL(url)
    u.pathname += u.pathname.endsWith('/') ? 'refill_status' : '/refill_status'
    const res = await fetch(u.toString(), { method: 'POST', body })
    const data = await tryJson(res)
    return data
  } catch {}
  return { error: 'refill_status_unavailable' }
}
