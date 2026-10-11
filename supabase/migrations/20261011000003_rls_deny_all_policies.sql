-- Supabase linter: RLS-enabled-no-policy INFO.
-- These tables are service-role-only (admin client / RPC). Add explicit
-- deny-all policies so the intent is machine-readable and the linter clears.
-- RLS remains enabled; anon/authenticated still get zero rows.

CREATE POLICY "deny_all_anon"
  ON public.contact_messages FOR ALL
  TO anon, authenticated
  USING (false) WITH CHECK (false);

CREATE POLICY "deny_all_anon"
  ON public.link_challenges FOR ALL
  TO anon, authenticated
  USING (false) WITH CHECK (false);

CREATE POLICY "deny_all_anon"
  ON public.login_challenges FOR ALL
  TO anon, authenticated
  USING (false) WITH CHECK (false);
