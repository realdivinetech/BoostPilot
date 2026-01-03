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

async function checkAllServices() {
  const { count: activeCount } = await supabase.from('services').select('*', { count: 'exact', head: true }).eq('is_active', true)
  const { count: inactiveCount } = await supabase.from('services').select('*', { count: 'exact', head: true }).eq('is_active', false)
  const { count: totalCount } = await supabase.from('services').select('*', { count: 'exact', head: true })

  console.log(`Active: ${activeCount}`)
  console.log(`Inactive: ${inactiveCount}`)
  console.log(`Total: ${totalCount}`)
}

checkAllServices()
