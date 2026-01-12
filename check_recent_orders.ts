
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })
dotenv.config()

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

const supabase = createClient(supabaseUrl!, supabaseKey!)

async function checkOrders() {
  const { data: orders, error } = await supabase
    .from('orders')
    .select('*, services(name)')
    .order('created_at', { ascending: false })
    .limit(10)

  if (error) {
    console.error('Error fetching orders:', error)
    return
  }

  console.table(orders.map(o => ({
    id: o.id.substring(0, 8),
    status: o.status,
    service: (o.services as any)?.name,
    charge: o.charge,
    currency: o.currency,
    created_at: o.created_at,
    error: o.details?.error || o.notes
  })))
}

checkOrders()
