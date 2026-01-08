import { createClient } from '@supabase/supabase-js'
import fs from 'fs'

const envContent = fs.readFileSync('.env.local', 'utf8')
const env = {}
envContent.split('\n').forEach(line => {
  const [key, value] = line.split('=')
  if (key && value) env[key.trim()] = value.trim()
})

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)

async function checkStructure() {
  const { data: platforms } = await supabase.from('platforms').select('*')
  const { data: categories } = await supabase.from('categories').select('*')
  const { data: services } = await supabase.from('services').select('*')

  console.log('--- Platforms ---')
  console.table(platforms?.map(p => ({ id: p.id, name: p.name, active: p.is_active })))
  
  console.log('\n--- Categories ---')
  console.table(categories?.map(c => ({ id: c.id, name: c.name, plat_id: c.platform_id, active: c.is_active })))

  console.log('\n--- Services (Top 5) ---')
  console.table(services?.slice(0, 5).map(s => ({ id: s.id, name: s.name, plat_id: s.platform_id, cat_id: s.category_id, active: s.is_active })))
}

checkStructure()
