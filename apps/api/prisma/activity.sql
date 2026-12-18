-- Preserve existing city streaks. Older records all represent verified visits.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public."CityStreak"
  ADD COLUMN visited boolean NOT NULL DEFAULT true,
  ADD COLUMN warmup boolean NOT NULL DEFAULT false;
GRANT UPDATE (visited, warmup) ON public."CityStreak" TO sayback_api;

-- Recover consecutive days from completed conversations (stored in UTC)
-- and the known run of dated check-ins. Undated stamps do not count.
WITH activity AS (
  SELECT owner, (created AT TIME ZONE 'UTC' AT TIME ZONE 'America/Toronto')::date AS day
  FROM public."Practice"
  WHERE review IS NOT NULL AND review <> 'null'::jsonb
  UNION
  SELECT owner, "lastDay" - n
  FROM public."CityStreak", LATERAL generate_series(0,days-1) AS n
), ranked AS (
  SELECT owner, day, max(day) OVER (PARTITION BY owner) AS latest,
         row_number() OVER (PARTITION BY owner ORDER BY day DESC) AS position
  FROM activity
)
INSERT INTO public."CityStreak" AS prior (owner,"lastDay",days,visited)
SELECT owner, latest, count(*)::int, false
FROM ranked
WHERE latest >= (now() AT TIME ZONE 'America/Toronto')::date - 1
  AND latest - day = position - 1
GROUP BY owner, latest
ON CONFLICT (owner) DO UPDATE SET
  visited = prior."lastDay" = excluded."lastDay",
  "lastDay" = excluded."lastDay", days = excluded.days;
COMMIT;
