import { createClient } from '@supabase/supabase-js'
import fs from 'fs'

const envContent = fs.readFileSync('.env.local', 'utf8')
const env = {}
envContent.split('\n').forEach(line => {
  const [key, value] = line.split('=')
  if (key && value) env[key.trim()] = value.trim()
})

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = env.SUPABASE_SERVICE_ROLE_KEY

const supabase = createClient(supabaseUrl, supabaseKey)

async function checkColumnTypes() {
  const { data, error } = await supabase.rpc('get_column_types', { table_name: 'users' })
  if (error) {
    // If RPC doesn't exist, try another way
    const { data: cols, error: err2 } = await supabase.from('users').select('*').limit(1)
    if (cols && cols.length > 0) {
      console.log('Sample user data types:')
      for (const [key, value] of Object.entries(cols[0])) {
        console.log(`${key}: ${typeof value} (${value})`)
      }
    }
  } else {
    console.log('Column types:', data)
  }
}

checkColumnTypes()
