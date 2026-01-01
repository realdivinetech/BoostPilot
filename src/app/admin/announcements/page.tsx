import { createClient } from '@/lib/supabase/server';
import { getAdminContext, canAccess } from '@/lib/auth';

export const dynamic = 'force-dynamic';

import { Button } from '@/components/ui/button';
import Link from 'next/link';
import AnnouncementsClient from '@/features/announcements/components/announcements-client';

export default async function AnnouncementsPage() {
  const supabase = createClient();
  const { role, user } = await getAdminContext();
  
  if (!user || !canAccess(role, 'announcements')) {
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

  const { data: announcements } = await supabase
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false });

  return <AnnouncementsClient initialAnnouncements={announcements || []} />;
}
