-- Add default_sort to categories table
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS default_sort TEXT DEFAULT 'id';

-- Comment explaining values: 'id', 'price_asc', 'price_desc', 'popularity'
COMMENT ON COLUMN public.categories.default_sort IS 'Default sorting for services in this category: id, price_asc, price_desc, popularity';
