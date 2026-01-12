
import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })
dotenv.config()

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const botKey = process.env.BOT_INTERNAL_KEY

if (!supabaseUrl || !supabaseKey || !botKey) {
  console.error('Missing config:', { supabaseUrl: !!supabaseUrl, supabaseKey: !!supabaseKey, botKey: !!botKey })
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function testPlaceOrder() {
  console.log('Testing place_order edge function...')
  
  // 1. Get a specific test user
  const TEST_USER_ID = 'e367faa8-ff77-444d-b895-bf7377203bfa'
  const { data: user } = await supabase.from('users').select('id, balance, currency').eq('id', TEST_USER_ID).single()
  if (!user) {
    console.error('Test user not found')
    return
  }
  console.log('Using user:', user.id, 'Balance:', user.balance, 'Currency:', user.currency)

  // 2. Get a test service (Telegram Members)
  const { data: service } = await supabase.from('services').select('id, name, min_qty').eq('id', 11348).single()
  if (!service) {
    console.error('Test service not found')
    return
  }
  console.log('Using service:', service.id, service.name)

  const payload = {
    user_id: user.id,
    service_id: service.id,
    link: 'https://example.com/test-final',
    quantity: 100 // Test with 100 members
  }

  console.log('Invoking place_order...')
  const { data, error } = await supabase.functions.invoke('place_order', {
    body: payload,
    headers: {
      'x-bot-key': botKey
    }
  })

  if (error) {
    console.error('Edge function error:', error)
    if (error.context) {
        try {
            const body = await error.context.json()
            console.error('Error body:', JSON.stringify(body, null, 2))
        } catch(e) {}
    }
  } else {
    console.log('Success:', data)
  }
}

testPlaceOrder()
