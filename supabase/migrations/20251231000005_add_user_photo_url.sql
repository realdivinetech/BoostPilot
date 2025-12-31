-- Add photo_url to users table for personalization
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS photo_url TEXT;
