-- The Liora List – update for: age gap, hair, looks, traits, job, languages, origins, moving.
-- Paste into Supabase: SQL Editor -> New query -> Run. Safe to run more than once.
-- (Also included at the end of setup.sql.)

alter table public.people add column if not exists pref_age_younger smallint;
alter table public.people add column if not exists pref_age_older smallint;
alter table public.people add column if not exists pref_hair text[];
alter table public.people add column if not exists looks_importance smallint;
alter table public.people add column if not exists pref_traits text[];
alter table public.people add column if not exists occupation text;
alter table public.people add column if not exists traits text[];
alter table public.people add column if not exists languages jsonb;
alter table public.people add column if not exists origins text;
alter table public.people add column if not exists can_relocate text;
alter table public.people add column if not exists hair text;
alter table public.people add column if not exists education text;
alter table public.people add column if not exists career_history text;
alter table public.people add column if not exists hobbies text[];
alter table public.people add column if not exists hobbies_more text;

alter table public.people drop constraint if exists people_extras_check;
alter table public.people add constraint people_extras_check check (
  (pref_age_younger is null or pref_age_younger between -15 and 15)
  and (pref_age_older is null or pref_age_older between -15 and 15)
  and (looks_importance is null or looks_importance between 1 and 10)
  and (can_relocate is null or can_relocate in ('yes','maybe','no'))
  and (hair is null or hair in ('blonde','light_brown','brunette','dark','red','other'))
  and (pref_hair is null or pref_hair <@ array['blonde','light_brown','brunette','dark','red','other']::text[])
  and (traits is null or cardinality(traits) <= 3)
  and (pref_traits is null or cardinality(pref_traits) <= 3)
  and (languages is null or jsonb_typeof(languages) = 'array')
  and (hobbies is null or cardinality(hobbies) <= 20)
);

-- Turn old fixed age ranges ("25 to 30") into a gap from their own age, where their age is known.
with a as (
  select id, coalesce(
    extract(year from age(current_date, date_of_birth))::int,
    extract(year from current_date)::int - birth_year,
    approx_age
  ) as age
  from public.people
  where pref_age_younger is null and pref_age_older is null
    and (pref_age_min is not null or pref_age_max is not null)
)
update public.people p set
  pref_age_younger = case when p.pref_age_min is null then null else least(15, greatest(-15, a.age - p.pref_age_min)) end,
  pref_age_older   = case when p.pref_age_max is null then null else least(15, greatest(-15, p.pref_age_max - a.age)) end,
  pref_age_min = null,
  pref_age_max = null
from a
where p.id = a.id and a.age is not null;
