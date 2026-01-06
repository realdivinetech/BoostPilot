-- Enable RLS for admin_roles
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read admin roles (needed for middleware and policies)
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Authenticated users can read admin roles' AND tablename = 'admin_roles') THEN
        CREATE POLICY "Authenticated users can read admin roles" ON public.admin_roles
            FOR SELECT TO authenticated
            USING (true);
    END IF;
END $$;

-- Allow owners to manage admin roles
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Owners can manage admin roles' AND tablename = 'admin_roles') THEN
        CREATE POLICY "Owners can manage admin roles" ON public.admin_roles
            FOR ALL TO authenticated
            USING (
                EXISTS (
                    SELECT 1 FROM public.admin_roles
                    WHERE email = auth.jwt() ->> 'email'
                    AND role = 'owner'
                )
            );
    END IF;
END $$;

-- Ensure the owner exists
INSERT INTO public.admin_roles (email, role)
VALUES ('divinefavourdamilare2019@gmail.com', 'owner')
ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role;
