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

async function checkSchema() {
  const tables = ['services', 'categories', 'platforms', 'providers']
  for (const table of tables) {
    const { data, error } = await supabase.from(table).select('*').limit(1)
    if (error) {
      console.error(`Error fetching from ${table}:`, error.message)
    } else {
      console.log(`Table ${table} exists and has ${data.length} rows (limit 1)`)
      if (data.length > 0) {
        console.log(`Columns for ${table}:`, Object.keys(data[0]).join(', '))
      }
    }
  }
}

checkSchema()
