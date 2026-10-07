-- READY TO APPLY (promoted from supabase/drafts/DRAFT_D7_realtime_publication.sql).
--
-- The three tables below are subscribed to by the mini-app UI but were never
-- added to the realtime publication, so every channel on them was silently dead.
--
-- NOTE: `ALTER PUBLICATION ... ADD TABLE` has no `IF NOT EXISTS` in Postgres,
-- so membership is guarded explicitly in a DO block — re-running is safe.

DO $$
DECLARE
  v_pub text := 'supabase_realtime';
  v_tbl text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = v_pub) THEN
    EXECUTE format('CREATE PUBLICATION %I', v_pub);
    RAISE NOTICE 'D7: created publication %', v_pub;
  END IF;

  FOREACH v_tbl IN ARRAY ARRAY['tickets', 'ticket_messages', 'notifications']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = v_pub AND schemaname = 'public' AND tablename = v_tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION %I ADD TABLE public.%I', v_pub, v_tbl);
      RAISE NOTICE 'D7: added public.% to publication %', v_tbl, v_pub;
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- POST-CHECK — the three tables must be present.
-- (pg_publication_tables exposes only schemaname/tablename/pubname; relreplident
--  has to be reached through pg_class joined on nspname+relname.)
-- ----------------------------------------------------------------------------
SELECT pt.schemaname,
       pt.tablename,
       c.relreplident AS replica_identity   -- 'd' = default (expected), 'f' = full
FROM pg_publication_tables pt
JOIN pg_class c     ON c.relname = pt.tablename
JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = pt.schemaname
WHERE pt.pubname = 'supabase_realtime'
  AND pt.schemaname = 'public'
ORDER BY pt.tablename;

-- RLS-enabled tables in the publication with zero policies are effectively
-- invisible to realtime subscribers. (Read-only diagnostic; expect no rows for
-- tickets / ticket_messages / notifications.)
SELECT pt.tablename
FROM pg_publication_tables pt
JOIN pg_class c     ON c.relname = pt.tablename
JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = pt.schemaname
WHERE pt.pubname = 'supabase_realtime'
  AND pt.schemaname = 'public'
  AND c.relrowsecurity
  AND NOT EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname = n.nspname AND p.tablename = c.relname
  );
