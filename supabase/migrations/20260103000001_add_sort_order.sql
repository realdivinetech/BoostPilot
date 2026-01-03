-- Migration to add sort_order to platforms, categories, and services
ALTER TABLE public.platforms ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0;

-- Optional: Add index for performance on sorting
CREATE INDEX IF NOT EXISTS idx_platforms_sort_order ON public.platforms(sort_order);
CREATE INDEX IF NOT EXISTS idx_categories_sort_order ON public.categories(sort_order);
CREATE INDEX IF NOT EXISTS idx_services_sort_order ON public.services(sort_order);
