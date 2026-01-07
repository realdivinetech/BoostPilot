'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';

const BUCKET_NAME = 'media';

export async function uploadMedia(formData: FormData) {
  const { role, user } = await getAdminContext();
  if (!canAccess(role, 'services')) throw new Error('Unauthorized');

  const file = formData.get('file') as File;
  if (!file) throw new Error('No file provided');

  // Server-side validation
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('File size too large (max 5MB)');
  }

  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Invalid file type');
  }

  const supabase = createClient();
  
  // Generate a unique file path
  const fileExt = file.name.split('.').pop();
  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
  const filePath = `library/${fileName}`;

  // 1. Upload to Storage
  const { data: storageData, error: storageError } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(filePath, file);

  if (storageError) {
    console.error('[MediaAction] Storage error:', storageError);
    throw new Error('Failed to upload to storage');
  }

  // 2. Get Public URL
  const { data: { publicUrl } } = supabase.storage
    .from(BUCKET_NAME)
    .getPublicUrl(filePath);

  // 3. Record in Database
  const { data: mediaData, error: dbError } = await supabase
    .from('media_library')
    .insert({
      file_name: file.name,
      file_path: filePath,
      file_url: publicUrl,
      file_type: file.type,
      file_size: file.size,
      uploaded_by: user?.id
    })
    .select()
    .single();

  if (dbError) {
    console.error('[MediaAction] Database error:', dbError);
    // Cleanup storage if DB fails
    await supabase.storage.from(BUCKET_NAME).remove([filePath]);
    throw new Error('Failed to record media in database');
  }

  revalidatePath('/admin/media');
  return mediaData;
}

export async function getMediaLibrary() {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'services')) throw new Error('Unauthorized');

  const supabase = createClient();
  const { data, error } = await supabase
    .from('media_library')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[MediaAction] Error fetching media:', error);
    throw new Error('Failed to fetch media library');
  }

  return data;
}

export async function deleteMedia(id: string, filePath: string) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'services')) throw new Error('Unauthorized');

  const supabase = createClient();

  // 1. Delete from Storage
  const { error: storageError } = await supabase.storage
    .from(BUCKET_NAME)
    .remove([filePath]);

  if (storageError) {
    console.error('[MediaAction] Storage delete error:', storageError);
    // Continue anyway to try and clean up DB
  }

  // 2. Delete from Database
  const { error: dbError } = await supabase
    .from('media_library')
    .delete()
    .eq('id', id);

  if (dbError) {
    console.error('[MediaAction] Database delete error:', dbError);
    throw new Error('Failed to delete media record');
  }

  revalidatePath('/admin/media');
}
