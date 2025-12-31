import { createClient } from '@/utils/supabase/server';
import { getAdminContext, canAccess } from '@/utils/auth';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import AnnouncementsClient from '@/components/announcements-client';

export default async function AnnouncementsPage() {
  const supabase = createClient();
  const { role, user } = await getAdminContext();
  
  if (!user || !canAccess(role, 'announcements')) {
    return (
      <div className="container mx-auto py-10 text-center">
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
