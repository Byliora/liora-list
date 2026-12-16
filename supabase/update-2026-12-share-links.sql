-- The Liora List – update for: sharing a profile with a potential match (read-only link).
-- Paste into Supabase: SQL Editor -> New query -> Run. Safe to run more than once.
-- (Also included at the end of setup.sql.)

-- One row per link Liora sends. Works for 30 days; she can turn it off any time.
create table if not exists public.shares (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  person_id        uuid not null references public.people(id) on delete cascade,
  sent_to          uuid references public.people(id) on delete set null,
  include_contact  boolean not null default false,
  photo_urls       text[],
  created_at       timestamptz not null default now(),
  expires_at       timestamptz not null default now() + interval '30 days'
);
create index if not exists shares_person_idx on public.shares (person_id);
alter table public.shares enable row level security;
drop policy if exists "owner only" on public.shares;
create policy "owner only" on public.shares
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
revoke all on public.shares from anon;
grant select, insert, update, delete on public.shares to authenticated;

-- What someone with the link sees. Never private notes, status, date of birth, exact
-- preferences or the update link; contact details only if Liora ticked them.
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
