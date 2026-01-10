import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminContext, canAccess } from '@/lib/auth';

export const dynamic = 'force-dynamic';

import { Button } from '@/components/ui/button';
import Link from 'next/link';
import AnnouncementsClient from '@/features/announcements/components/announcements-client';

export default async function AnnouncementsPage() {
  console.log('[AnnouncementsPage] Rendering AnnouncementsPage');
  const supabase = createClient();
  let user, role;
  
  try {
    const context = await getAdminContext();
    user = context.user;
    role = context.role;
    console.log('[AnnouncementsPage] Auth context:', { email: context.email, role });
  } catch (e) {
    console.error('[AnnouncementsPage] Auth error:', e);
    throw e;
  }
  
  if (!user || !canAccess(role, 'announcements')) {
    console.warn('[AnnouncementsPage] Unauthorized access attempt');
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-4">
        <h1 className="text-3xl font-bold mb-4 text-red-500">Access Denied</h1>
        <p>You do not have permission to manage announcements.</p>
        <Button asChild className="mt-4">
          <Link href="/admin">Return to Dashboard</Link>
        </Button>
      </div>
    );
  }

  console.log('[AnnouncementsPage] Fetching announcements');
  let announcements = [];
  try {
    const { data, error } = await supabase
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false });

    if (error || !data || data.length === 0) {
      if (error) console.error('[AnnouncementsPage] Announcements fetch error:', error);
      if (role === 'owner') {
        console.log('[AnnouncementsPage] Attempting owner-level bypass for announcements');
        const { data: adminAnnouncements, error: adminError } = await createAdminClient()
          .from('announcements')
          .select('*')
          .order('created_at', { ascending: false });
        
        if (adminError) {
          console.error('[AnnouncementsPage] Admin bypass failed:', adminError);
        } else {
          announcements = adminAnnouncements;
        }
      }
    } else {
      announcements = data;
    }
    console.log(`[AnnouncementsPage] Data loaded: ${announcements?.length || 0} announcements`);
  } catch (e) {
    console.error('[AnnouncementsPage] Critical data fetch error:', e);
    throw e;
  }

  return <AnnouncementsClient initialAnnouncements={announcements || []} />;
}
