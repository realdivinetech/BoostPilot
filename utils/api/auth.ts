import { createAdminClient } from '@/utils/supabase/admin'
import { NextResponse } from 'next/server'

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
    const supabase = admin
    const { data: roleRec } = await supabase.from('admin_roles').select('role').eq('email', email).maybeSingle()
    if (!roleRec?.role) {
      return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
    }
    return { ok: true, email, role: roleRec.role }
  } catch (e: any) {
    return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }
}
