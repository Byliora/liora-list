-- The Liora List – update for: sending someone a link to check and update their own profile.
-- Paste into Supabase: SQL Editor -> New query -> Run. Safe to run more than once.
-- (Also included at the end of setup.sql.)

-- A private link per person, made when Liora taps "Send them their form". Works for 30 days, once.
alter table public.people add column if not exists edit_token uuid;
alter table public.people add column if not exists edit_token_at timestamptz;
create unique index if not exists people_edit_token_idx on public.people (edit_token) where edit_token is not null;

-- An update waits in the inbox like any form, marked with who it's for.
alter table public.submissions add column if not exists person_id uuid references public.people(id) on delete cascade;

-- Is this update link live? (Takes text so a bad link is just "no".)
create or replace function public.edit_link_ok(t text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.people
    where edit_token::text = t and edit_token_at > now() - interval '30 days'
  )
$$;
revoke all on function public.edit_link_ok(text) from public;
grant execute on function public.edit_link_ok(text) to anon, authenticated;

-- What the person sees on their link: only the fields the form asks. Never status, notes or photos.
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
      'looks_importance','pref_hair','pref_traits'
    ])
  )
  from public.people p
  where p.edit_token::text = t and p.edit_token_at > now() - interval '30 days'
$$;
revoke all on function public.profile_for_edit(text) from public;
grant execute on function public.profile_for_edit(text) to anon, authenticated;

-- Send the update in. Same checks as the open form; the link then stops working.
create or replace function public.submit_profile_update(
  t text, p jsonb, photos text[], by_who text, by_name text, by_contact text
) returns void language plpgsql security definer set search_path = public as $$
declare
  target public.people%rowtype;
begin
  select * into target from public.people
  where edit_token::text = t and edit_token_at > now() - interval '30 days';
  if target.id is null then raise exception 'This link is not open'; end if;
  if length(p::text) > 20000 then raise exception 'Too long'; end if;
  if coalesce(trim(p->>'first_name'), '') = '' or coalesce(trim(p->>'surname'), '') = '' then
    raise exception 'First name and surname are needed';
  end if;
  if by_who is not null and by_who not in ('single','parent','other') then raise exception 'Bad value'; end if;
  if (select count(*) from public.submissions where owner_id = target.owner_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Too many submissions right now. Please try again later.';
  end if;
  if photos is not null and (
    coalesce(array_length(photos, 1), 0) > 6
    or exists (select 1 from unnest(photos) x where x not like t || '/%')
  ) then
    raise exception 'Bad photos';
  end if;
  insert into public.submissions (owner_id, payload, photo_paths, submitted_by, submitter_name, submitter_contact, person_id)
  values (target.owner_id, p, photos, by_who, left(by_name, 200), left(by_contact, 200), target.id);
  update public.people set edit_token = null, edit_token_at = null where id = target.id;
end $$;
revoke all on function public.submit_profile_update(text, jsonb, text[], text, text, text) from public;
grant execute on function public.submit_profile_update(text, jsonb, text[], text, text, text) to anon, authenticated;

-- Photos sent with an update link go in the same private folder system as the open form.
drop policy if exists "form photos upload" on storage.objects;
create policy "form photos upload" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'submissions'
    and (public.form_is_open((storage.foldername(name))[1]) or public.edit_link_ok((storage.foldername(name))[1]))
  );
