-- Add missing fields to users table
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS first_name TEXT,
ADD COLUMN IF NOT EXISTS last_name TEXT,
ADD COLUMN IF NOT EXISTS last_seen TIMESTAMPTZ DEFAULT NOW();

-- Update existing users to have a last_seen value if they don't
UPDATE public.users SET last_seen = created_at WHERE last_seen IS NULL;
