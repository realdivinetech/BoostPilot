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

async function checkRelations() {
  const { data: platforms } = await supabase.from('platforms').select('*')
  console.log('Platforms:', JSON.stringify(platforms, null, 2))

  const { data: services } = await supabase.from('services').select('id, name, platform_id, category_id').eq('is_active', true)
  console.log('Active Services:', JSON.stringify(services, null, 2))
}

checkRelations()
