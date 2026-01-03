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

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing env vars')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function checkServices() {
  const { data, error, count } = await supabase
    .from('services')
    .select('*', { count: 'exact' })
    .eq('is_active', true)
  
  if (error) {
    console.error('Error fetching services:', error)
  } else {
    console.log(`Found ${count} active services`)
    if (data && data.length > 0) {
      console.log('First service:', JSON.stringify(data[0], null, 2))
    }
  }
}

checkServices()
