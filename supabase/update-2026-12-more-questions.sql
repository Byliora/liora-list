-- ---------------------------------------------------------------
-- More questions, Gold, and reasons an idea didn't go ahead (December 2026)
-- ---------------------------------------------------------------

alter table public.people add column if not exists birthplace text;
alter table public.people add column if not exists nationality text;
alter table public.people add column if not exists kids smallint;
alter table public.people add column if not exists wants_kids text;
alter table public.people add column if not exists smokes boolean;
alter table public.people add column if not exists turn_ons text;
alter table public.people add column if not exists turn_offs text;
alter table public.people add column if not exists missed_before text;
alter table public.people add column if not exists pref_languages text[];
alter table public.people add column if not exists pref_height_min smallint;
-- Private to Liora: never on a form, a shared profile or any public link.
alter table public.people add column if not exists gold boolean not null default false;

alter table public.people drop constraint if exists people_extras_check;
alter table public.people add constraint people_extras_check check (
  (pref_age_younger is null or pref_age_younger between -15 and 15)
  and (pref_age_older is null or pref_age_older between -15 and 15)
  and (looks_importance is null or looks_importance between 1 and 10)
  and (can_relocate is null or can_relocate in ('yes','maybe','no'))
  and (hair is null or hair in ('blonde','light_brown','brunette','dark','red','other'))
  and (pref_hair is null or pref_hair <@ array['blonde','light_brown','brunette','dark','red','other']::text[])
  and (traits is null or cardinality(traits) <= 5)
  and (pref_traits is null or cardinality(pref_traits) <= 5)
  and (languages is null or jsonb_typeof(languages) = 'array')
  and (hobbies is null or cardinality(hobbies) <= 20)
  and (kids is null or kids between 0 and 20)
  and (wants_kids is null or wants_kids in ('yes','maybe','no'))
  and (pref_languages is null or cardinality(pref_languages) <= 10)
  and (pref_height_min is null or pref_height_min between 120 and 220)
);

-- When an idea doesn't go ahead: who said no, and why.
alter table public.ideas add column if not exists rejected_by text;
alter table public.ideas add column if not exists reject_reasons text[];
alter table public.ideas add column if not exists reject_note text;
alter table public.ideas drop constraint if exists ideas_rejected_by_check;
alter table public.ideas add constraint ideas_rejected_by_check check (rejected_by is null or rejected_by in ('a','b','both'));

-- The update link now asks the new questions too. Gold, status and notes are never included.
create or replace function public.profile_for_edit(t text)
returns jsonb language sql stable security definer set search_path = public as $$
  select (
    select jsonb_object_agg(key, value) from jsonb_each(to_jsonb(p))
    where key = any (array[
      'first_name','surname','gender','date_of_birth','birth_year','height_cm','country','city','area',
      'religious_level','kosher_level','community','phone','email','instagram','linkedin',
      'contact_who','contact_name','contact_phone','contact_email','description','looking_for',
      'pref_age_younger','pref_age_older','pref_religious','pref_kosher','pref_community','pref_countries','pref_anywhere',
      'occupation','education','career_history','hobbies','traits','languages','origins','can_relocate','hair',
      'looks_importance','pref_hair','pref_traits',
      'birthplace','nationality','kids','wants_kids','smokes','turn_ons','turn_offs','missed_before',
      'pref_languages','pref_height_min'
    ])
  )
  from public.people p
  where p.edit_token::text = t and p.edit_token_at > now() - interval '30 days'
$$;
revoke all on function public.profile_for_edit(text) from public;
grant execute on function public.profile_for_edit(text) to anon, authenticated;

-- A shared profile now also shows where they were born and their nationality. Never Gold.
create or replace function public.shared_profile(t text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'first_name', p.first_name,
    'surname', p.surname,
    'gender', p.gender,
    'age', coalesce(extract(year from age(current_date, p.date_of_birth))::int,
                    extract(year from current_date)::int - p.birth_year, p.approx_age),
    'age_approx', p.date_of_birth is null,
    'country', p.country, 'city', p.city, 'area', p.area,
    'birthplace', p.birthplace, 'nationality', p.nationality,
    'height_cm', p.height_cm,
    'religious_level', p.religious_level, 'kosher_level', p.kosher_level,
    'community', to_jsonb(p.community), 'origins', p.origins,
    'occupation', p.occupation, 'education', p.education, 'career_history', p.career_history,
    'hobbies', to_jsonb(p.hobbies), 'traits', to_jsonb(p.traits), 'languages', p.languages,
    'can_relocate', p.can_relocate,
    'description', p.description, 'pref_traits', to_jsonb(p.pref_traits), 'looking_for', p.looking_for,
    'photos', to_jsonb(s.photo_urls),
    'phone', case when s.include_contact then p.phone end,
    'email', case when s.include_contact then p.email end,
    'instagram', case when s.include_contact then p.instagram end,
    'linkedin', case when s.include_contact then p.linkedin end,
    'contact_who', case when s.include_contact then p.contact_who end,
    'contact_name', case when s.include_contact then p.contact_name end,
    'contact_phone', case when s.include_contact then p.contact_phone end,
    'contact_email', case when s.include_contact then p.contact_email end,
    'expires_at', s.expires_at
  ))
  from public.shares s join public.people p on p.id = s.person_id
  where s.id::text = t and s.expires_at > now()
$$;
revoke all on function public.shared_profile(text) from public;
grant execute on function public.shared_profile(text) to anon, authenticated;
