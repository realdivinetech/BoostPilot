
import { getAdminContext, canAccess } from '@/lib/auth';
import Link from 'next/link';
import AnnouncementsClient from '@/features/announcements/components/AnnouncementsClient';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export default async function AnnouncementsPage() {
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'announcements')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <Link className="underline" href="/login">sign in</Link> as an admin.</p>
      </div>
    );
  }

  const adminSupabase = createAdminClient();
  const { data: announcements, error } = await adminSupabase.from('announcements').select('*');

  if (error) {
    console.error('Error fetching announcements:', error);
  }

  return <AnnouncementsClient initialAnnouncements={announcements || []} />;
}
