-- Run after visits.sql. No coordinates, place codes or visit history in this table.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE TABLE public."CityStreak" (
  owner text PRIMARY KEY,
  "lastDay" date NOT NULL,
  days integer NOT NULL CHECK (days >= 1)
);
ALTER TABLE public."CityStreak" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."CityStreak" FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ("lastDay", days) ON public."CityStreak" TO sayback_api;
CREATE POLICY city_streak_owner ON public."CityStreak" FOR ALL TO sayback_api
  USING (owner = (SELECT nullif(current_setting('sayback.owner', true), '')))
  WITH CHECK (owner = (SELECT nullif(current_setting('sayback.owner', true), '')));
COMMIT;
