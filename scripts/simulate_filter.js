import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const envContent = fs.readFileSync('.env.local', 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const [key, ...value] = line.split('=');
  if (key && value) env[key.trim()] = value.join('=').trim();
});

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function simulateFiltering() {
  console.log('--- Simulating API Data Fetch ---');
  
  // 1. Fetch categories as /api/miniapp/init does
  const { data: dbCategories } = await supabase
    .from('categories')
    .select('*, platforms:platform_id(*)')
    .eq('is_active', true);
    
  console.log(`Fetched ${dbCategories?.length} categories`);

  // 2. Fetch services as /api/miniapp/services does
  const { data: services } = await supabase
    .from('services')
    .select('*, categories:category_id(*), platforms:platform_id(*), providers:provider_id(*)')
    .eq('is_active', true);

  console.log(`Fetched ${services?.length} services`);

  if (!services || services.length === 0) {
    console.log('No services found!');
    return;
  }

  const s = services[0];
  console.log('\n--- First Service Data ---');
  console.log('ID:', s.id);
  console.log('Name:', s.name);
  console.log('platform_id:', s.platform_id);
  console.log('category_id:', s.category_id);
  console.log('platforms join:', JSON.stringify(s.platforms));
  console.log('categories join:', JSON.stringify(s.categories));

  // 3. Simulate filtering logic
  const selectedPlatformId = null;
  const selectedCategory = null;
  const searchQuery = '';
  const favorites = [];
  const showFavoritesOnly = false;

  console.log('\n--- Simulating Filter ---');
  
  const matchesSearch = !searchQuery || 
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (s.category && s.category.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (s.categories?.name && s.categories.name.toLowerCase().includes(searchQuery.toLowerCase()));
  
  const platformId = s.platforms?.id || s.platform_id;
  const matchesPlatform = !selectedPlatformId || platformId === selectedPlatformId;
  
  const categoryName = s.categories?.name || s.category;
  const matchesCategory = !selectedCategory || categoryName === selectedCategory;

  const matchesFavorite = !showFavoritesOnly || favorites.includes(s.id);

  console.log('matchesSearch:', matchesSearch);
  console.log('matchesPlatform:', matchesPlatform);
  console.log('matchesCategory:', matchesCategory);
  console.log('matchesFavorite:', matchesFavorite);
  console.log('TOTAL MATCH:', matchesSearch && matchesPlatform && matchesCategory && matchesFavorite);
}

simulateFiltering();
