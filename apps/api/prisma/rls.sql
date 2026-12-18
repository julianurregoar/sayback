-- Run once as the migration owner after setup.sql. Provision the login password separately.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE ROLE sayback_api LOGIN NOINHERIT NOBYPASSRLS NOCREATEDB NOCREATEROLE;
GRANT CONNECT ON DATABASE postgres TO sayback_api;
GRANT USAGE ON SCHEMA public TO sayback_api;
ALTER ROLE sayback_api SET search_path = pg_catalog, public;

ALTER TABLE public."Practice" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Allowance" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."Practice", public."Allowance" FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public."Practice" TO sayback_api;
GRANT SELECT, INSERT, UPDATE ("count") ON public."Allowance" TO sayback_api;

-- An unset or cleared transaction context must never authorize a row.
CREATE POLICY practice_read ON public."Practice" FOR SELECT TO sayback_api
  USING (owner = (SELECT nullif(current_setting('sayback.owner', true), '')));
CREATE POLICY practice_create ON public."Practice" FOR INSERT TO sayback_api
  WITH CHECK (owner = (SELECT nullif(current_setting('sayback.owner', true), '')));
CREATE POLICY practice_delete ON public."Practice" FOR DELETE TO sayback_api
  USING (owner = (SELECT nullif(current_setting('sayback.owner', true), '')));

-- Quota transactions may touch only this user's counter and the shared counter
-- for the same date and mode. Regular practice transactions get no quota access.
-- PostgreSQL also applies USING as WITH CHECK on writes for this ALL policy.
CREATE POLICY quota_bucket ON public."Allowance" FOR ALL TO sayback_api
  USING (
    nullif(current_setting('sayback.owner', true), '') IS NOT NULL
    AND current_setting('sayback.bucket', true) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}:(call|turn)$'
    AND id IN (
      current_setting('sayback.owner', true) || ':' || current_setting('sayback.bucket', true),
      'global:' || current_setting('sayback.bucket', true)
    )
  );
COMMIT;
