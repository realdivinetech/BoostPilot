import { getAdminContext, canAccess } from '@/lib/auth';
import { redirect } from 'next/navigation';
import MediaClient from '@/features/media/components/media-client';

export const dynamic = 'force-dynamic';

export default async function MediaPage() {
  const { user, role } = await getAdminContext();
  
  if (!user) {
    redirect('/login');
  }
  if (!canAccess(role, 'services')) {
    redirect('/access-denied');
  }

  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  
  const { data: media, error } = await adminSupabase
    .from('media_library')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to fetch media:', error);
  }

  return <MediaClient initialMedia={media || []} />;
}
