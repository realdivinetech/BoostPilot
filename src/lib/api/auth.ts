import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'
import { getAdminRole } from '../auth-db'

export async function requireAdminAuth(req: Request) {
  const auth = req.headers.get('authorization') || ''
  const token = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : ''
  if (!token) {
    return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  }
  try {
    const admin = createAdminClient()
    const { data, error } = await admin.auth.getUser(token as any)
    if (error || !data?.user?.email) {
      return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
    }
    const email = String(data.user.email).toLowerCase()
    const role = await getAdminRole(email)
    
    if (!role) {
      return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
    }
    return { ok: true, email, role }
  } catch (e: any) {
    return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }
}
