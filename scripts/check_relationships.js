import { createClient } from '@supabase/supabase-js'
import fs from 'fs'

const envContent = fs.readFileSync('.env.local', 'utf8')
const env = {}
envContent.split('\n').forEach(line => {
  const [key, ...valueParts] = line.split('=')
  const value = valueParts.join('=')
  if (key && value) env[key.trim()] = value.trim().replace(/^["']|["']$/g, '')
})

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = env.SUPABASE_SERVICE_ROLE_KEY

const supabase = createClient(supabaseUrl, supabaseKey)

async function checkRelationships() {
  console.log('--- Platforms ---')
  const { data: platforms } = await supabase.from('platforms').select('*').eq('is_active', true)
  console.table(platforms.map(p => ({ id: p.id, name: p.name })))

  console.log('\n--- Categories ---')
  const { data: categories } = await supabase.from('categories').select('*, platforms:platform_id(name)').eq('is_active', true)
  console.table(categories.map(c => ({ 
    id: c.id, 
    name: c.name, 
    platform_id: c.platform_id,
    platform_name: c.platforms?.name
  })))

  console.log('\n--- Services ---')
  const { data: services } = await supabase.from('services').select('*, categories:category_id(name), platforms:platform_id(name)').eq('is_active', true)
  console.table(services.map(s => ({ 
    id: s.id, 
    name: s.name, 
    category_id: s.category_id,
    category_name: s.categories?.name,
    platform_id: s.platform_id,
    platform_name: s.platforms?.name
  })))
}

checkRelationships()
