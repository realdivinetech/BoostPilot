-- Enable real-time for announcements
ALTER PUBLICATION supabase_realtime ADD TABLE public.announcements;

-- Enable real-time for orders (for status updates)
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;

-- Enable real-time for services (for price/status updates)
ALTER PUBLICATION supabase_realtime ADD TABLE public.services;

-- Enable real-time for platforms and categories (for visibility/sort updates)
ALTER PUBLICATION supabase_realtime ADD TABLE public.platforms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.categories;
