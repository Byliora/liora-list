-- ---------------------------------------------------------------
-- "Just for Liora": what the single tells her privately (December 2026)
-- Never part of a shared profile (shared_profile lists its fields one by one).
-- ---------------------------------------------------------------
alter table public.people add column if not exists for_liora text;

-- The update link shows their own private answer back to them, so they can change it.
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
      'pref_languages','pref_height_min','for_liora'
    ])
  )
  from public.people p
  where p.edit_token::text = t and p.edit_token_at > now() - interval '30 days'
$$;
revoke all on function public.profile_for_edit(text) from public;
grant execute on function public.profile_for_edit(text) to anon, authenticated;
