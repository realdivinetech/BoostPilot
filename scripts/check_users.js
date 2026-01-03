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

async function checkUsers() {
  const { data, error } = await supabase.from('users').select('*').limit(1)
  if (error) {
    console.error(`Error fetching from users:`, error.message)
  } else {
    console.log(`Table users exists and has ${data.length} rows (limit 1)`)
    if (data.length > 0) {
      console.log(`Columns for users:`, Object.keys(data[0]).join(', '))
    }
  }
}

checkUsers()
