-- Run after rls.sql. Only the earned city mark is retained, with no GPS or timestamp.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE TABLE public."CityStamp" (
  owner text NOT NULL,
  code text NOT NULL CHECK (code IN (
    'first','coffee','apartment','job','neighbour','streetcar','counter','free','repeat','five'
  )),
  PRIMARY KEY (owner, code)
);
ALTER TABLE public."CityStamp" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."CityStamp" FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public."CityStamp" TO sayback_api;
CREATE POLICY city_stamp_owner ON public."CityStamp" FOR ALL TO sayback_api
  USING (owner = (SELECT nullif(current_setting('sayback.owner', true), '')))
  WITH CHECK (owner = (SELECT nullif(current_setting('sayback.owner', true), '')));
COMMIT;
