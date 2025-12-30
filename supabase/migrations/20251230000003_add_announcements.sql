-- Create announcements table
CREATE TABLE public.announcements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    type TEXT DEFAULT 'info', -- info, warning, success, promotion
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

-- Public read for announcements
CREATE POLICY "Public read active announcements" ON public.announcements
    FOR SELECT USING (is_active = true);

-- Admin manage announcements (handled by service role/admin context)
CREATE POLICY "Admin manage announcements" ON public.announcements
    FOR ALL USING (true);

-- Update tickets table to include categories if not present
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tickets' AND column_name='category') THEN
        ALTER TABLE public.tickets ADD COLUMN category TEXT DEFAULT 'general';
    END IF;
END $$;

-- Trigger for updated_at on announcements
CREATE TRIGGER update_announcements_updated_at
    BEFORE UPDATE ON public.announcements
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
