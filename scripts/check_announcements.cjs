
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function checkAnnouncements() {
  const { data, error } = await supabase
    .from('announcements')
    .select('*');

  if (error) {
    console.error('Error fetching announcements:', error);
    return;
  }

  console.log('Announcements in DB:');
  console.log(JSON.stringify(data, null, 2));
}

checkAnnouncements();
