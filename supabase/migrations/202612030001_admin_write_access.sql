-- Admin-only writes for game data. No data rows are modified or deleted.
-- Bootstrap the initial administrator separately after deployment; never commit a UID here.
BEGIN;

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS private.admin_users (
    user_id uuid PRIMARY KEY
);
REVOKE ALL ON TABLE private.admin_users FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_game_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
    SELECT auth.uid() IS NOT NULL
       AND EXISTS (
            SELECT 1
            FROM private.admin_users AS admins
            WHERE admins.user_id = auth.uid()
       );
$function$;

REVOKE ALL ON FUNCTION public.is_game_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_game_admin() TO anon, authenticated;

-- Remove all existing write policies, including the currently deployed permissive
-- policies regardless of their exact names. Preserve every SELECT policy.
DO $block$
DECLARE
    policy_row record;
BEGIN
    FOR policy_row IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename IN ('game_sessions', 'game_results')
          AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
    LOOP
        EXECUTE format('DROP POLICY %I ON %I.%I',
                       policy_row.policyname, policy_row.schemaname, policy_row.tablename);
    END LOOP;
END;
$block$;

CREATE POLICY "Admins can insert game_sessions" ON public.game_sessions
    FOR INSERT TO authenticated WITH CHECK (public.is_game_admin());
CREATE POLICY "Admins can update game_sessions" ON public.game_sessions
    FOR UPDATE TO authenticated USING (public.is_game_admin())
    WITH CHECK (public.is_game_admin());
CREATE POLICY "Admins can delete game_sessions" ON public.game_sessions
    FOR DELETE TO authenticated USING (public.is_game_admin());

CREATE POLICY "Admins can insert game_results" ON public.game_results
    FOR INSERT TO authenticated WITH CHECK (public.is_game_admin());
CREATE POLICY "Admins can update game_results" ON public.game_results
    FOR UPDATE TO authenticated USING (public.is_game_admin())
    WITH CHECK (public.is_game_admin());
CREATE POLICY "Admins can delete game_results" ON public.game_results
    FOR DELETE TO authenticated USING (public.is_game_admin());

-- RLS is not a substitute for SQL privileges. Revoke write grants from PUBLIC and
-- anon, then grant authenticated the SQL privileges required for the admin-only
-- policies above. Preserve existing public SELECT grants and SELECT policies.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
    ON TABLE public.game_sessions, public.game_results FROM PUBLIC, anon, authenticated;
GRANT INSERT, UPDATE, DELETE
    ON TABLE public.game_sessions, public.game_results TO authenticated;

COMMIT;

-- Manual one-time bootstrap after deploy (run privately as a trusted DB operator):
-- INSERT INTO private.admin_users (user_id) VALUES ('<verified-auth.users-uuid>');
-- The placeholder above is documentation only and must never be executed literally.
