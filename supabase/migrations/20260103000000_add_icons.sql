-- Migration to add icons to platforms, categories, and services

-- 1. Add icon columns
ALTER TABLE public.platforms ADD COLUMN IF NOT EXISTS icon TEXT;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS icon TEXT;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS icon TEXT;

-- 2. Set default icons for existing platforms
UPDATE public.platforms SET icon = '📸' WHERE name ILIKE '%Instagram%';
UPDATE public.platforms SET icon = '🎵' WHERE name ILIKE '%TikTok%';
UPDATE public.platforms SET icon = '🎥' WHERE name ILIKE '%YouTube%';
UPDATE public.platforms SET icon = '✖️' WHERE name ILIKE '%Twitter%' OR name ILIKE '%X%';
UPDATE public.platforms SET icon = '🔵' WHERE name ILIKE '%Facebook%';
UPDATE public.platforms SET icon = '📱' WHERE name ILIKE '%Telegram%';
UPDATE public.platforms SET icon = '🎵' WHERE name ILIKE '%Spotify%';
UPDATE public.platforms SET icon = '👻' WHERE name ILIKE '%Snapchat%';
UPDATE public.platforms SET icon = '💼' WHERE name ILIKE '%LinkedIn%';
UPDATE public.platforms SET icon = '📌' WHERE name ILIKE '%Pinterest%';
UPDATE public.platforms SET icon = '👾' WHERE name ILIKE '%Discord%';
UPDATE public.platforms SET icon = '🎮' WHERE name ILIKE '%Twitch%';

-- 3. Set a generic default for others
UPDATE public.platforms SET icon = '✨' WHERE icon IS NULL;
