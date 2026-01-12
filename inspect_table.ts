
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })
dotenv.config()

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

const supabase = createClient(supabaseUrl, supabaseKey)

async function inspectTable() {
  const { data, error } = await supabase.rpc('get_table_info', { t_name: 'orders' })
  if (error) {
    // If RPC doesn't exist, try a raw query via another way or just check columns
    console.log('Error fetching table info, trying direct select...')
    const { data: cols, error: colError } = await supabase.from('orders').select('*').limit(0)
    if (colError) console.error('Column error:', colError)
    else console.log('Columns:', Object.keys(cols[0] || {}))
  } else {
    console.log('Table info:', data)
  }
}

inspectTable()
