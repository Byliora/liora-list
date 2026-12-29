-- The Liora List (Lite) – one-off database setup
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run.
-- Safe to run more than once.

-- ---------------------------------------------------------------
-- People (one row per single)
-- ---------------------------------------------------------------
create table if not exists public.people (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  first_name       text not null,
  surname          text not null,
  gender           text not null check (gender in ('male', 'female')),
  date_of_birth    date,
  birth_year       smallint check (birth_year between 1900 and 2100),
  approx_age       smallint check (approx_age between 15 and 120),
  country          text,
  city             text,
  area             text,
  height_cm        smallint check (height_cm between 100 and 230),
  religious_level  smallint,
  kosher_level     smallint,
  community        text[],
  status           text not null default 'Available'
                   check (status in ('Available','Redt','Researching','Dating','On hold','Engaged','Married','Withdrawn')),
  phone            text,
  email            text,
  contact_who      text check (contact_who in ('single','mother','father','other')),
  contact_name     text,
  contact_phone    text,
  contact_email    text,
  description      text,
  looking_for      text,
  private_notes    text,
  photo_path       text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists people_owner_idx on public.people (owner_id);

-- Religious level (1 Not religious … 4 Fully religious), kosher level (1 … 4)
-- and community "type" tick boxes. Written so re-running upgrades an older copy.
alter table public.people add column if not exists kosher_level smallint;
alter table public.people add column if not exists community text[];
alter table public.people add column if not exists instagram text;
alter table public.people add column if not exists linkedin text;
-- What they're looking for (used for Possible matches)
alter table public.people add column if not exists pref_age_min smallint;
alter table public.people add column if not exists pref_age_max smallint;
alter table public.people add column if not exists pref_religious smallint[];
alter table public.people add column if not exists pref_kosher smallint[];
alter table public.people add column if not exists pref_community text[];
alter table public.people add column if not exists pref_countries text[];
alter table public.people add column if not exists pref_anywhere boolean not null default false;
alter table public.people drop constraint if exists people_religious_level_check;
update public.people set religious_level = 4 where religious_level > 4;
alter table public.people add constraint people_religious_level_check check (religious_level between 1 and 4);
alter table public.people drop constraint if exists people_kosher_level_check;
alter table public.people add constraint people_kosher_level_check check (kosher_level between 1 and 4);
alter table public.people drop constraint if exists people_community_check;
alter table public.people add constraint people_community_check check (
  community <@ array['sephardi','ashkenazi','mizrachi','yemeni','gruzini','chareidi','chabad','other']::text[]
);

-- ---------------------------------------------------------------
-- Ideas ("maybe X for Y")
-- ---------------------------------------------------------------
create table if not exists public.ideas (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  person_a    uuid references public.people(id) on delete set null,
  person_b    uuid references public.people(id) on delete set null,
  note        text,
  archived    boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists ideas_owner_idx on public.ideas (owner_id);

-- Keep "last updated" accurate
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists people_touch on public.people;
create trigger people_touch before update on public.people
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------
-- Security: every row is visible only to the account that owns it
-- ---------------------------------------------------------------
alter table public.people enable row level security;
alter table public.ideas  enable row level security;

drop policy if exists "owner only" on public.people;
create policy "owner only" on public.people
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "owner only" on public.ideas;
create policy "owner only" on public.ideas
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

revoke all on public.people from anon;
revoke all on public.ideas  from anon;

-- Newer Supabase projects don't grant table access to signed-in users by default.
-- Row-level security above still limits every row to its owner.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.people, public.ideas to authenticated;

-- ---------------------------------------------------------------
-- Photos: private bucket, each file stored under the owner's own folder
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

drop policy if exists "photos owner only" on storage.objects;
create policy "photos owner only" on storage.objects
  for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------
-- Keep-alive: a twice-weekly GitHub job calls this so the free
-- project never pauses. It returns 1 and reads no data.
-- ---------------------------------------------------------------
create or replace function public.keepalive()
returns integer language sql stable as $$ select 1 $$;

revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;

-- ---------------------------------------------------------------
-- Mazal tov wall dates (on the idea that brought the couple together)
-- ---------------------------------------------------------------
alter table public.ideas add column if not exists engaged_on date;
alter table public.ideas add column if not exists wedding_on date;

-- ---------------------------------------------------------------
-- Settings: one row per account
-- ---------------------------------------------------------------
create table if not exists public.settings (
  owner_id         uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  people_view      text not null default 'cards' check (people_view in ('cards','list')),
  hide_on_hold     boolean not null default true,
  default_country  text,
  updated_at       timestamptz not null default now()
);
alter table public.settings enable row level security;
drop policy if exists "owner only" on public.settings;
create policy "owner only" on public.settings
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
revoke all on public.settings from anon;
grant select, insert, update, delete on public.settings to authenticated;

-- ---------------------------------------------------------------
-- Several photos per person (main first; photo_path mirrors the first)
-- ---------------------------------------------------------------
alter table public.people add column if not exists photo_paths text[];
update public.people set photo_paths = array[photo_path] where photo_path is not null and photo_paths is null;

-- ---------------------------------------------------------------
-- Public "By Liora" form. Visitors can only submit; they can never read.
-- Submissions wait in Liora's inbox until she approves or deletes them.
-- ---------------------------------------------------------------
alter table public.settings add column if not exists form_enabled boolean not null default false;
alter table public.settings add column if not exists form_token uuid not null default gen_random_uuid();

create table if not exists public.submissions (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null references auth.users(id) on delete cascade,
  payload            jsonb not null,
  photo_paths        text[],
  submitted_by       text check (submitted_by in ('single','parent','other')),
  submitter_name     text,
  submitter_contact  text,
  consent_at         timestamptz not null default now(),
  created_at         timestamptz not null default now()
);
alter table public.submissions enable row level security;
drop policy if exists "owner reads and deletes" on public.submissions;
create policy "owner reads and deletes" on public.submissions
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
revoke all on public.submissions from anon;
grant select, delete on public.submissions to authenticated;

-- Is this form link switched on? (Takes text so a bad link is just "no".)
create or replace function public.form_is_open(t text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.settings where form_token::text = t and form_enabled)
$$;
revoke all on function public.form_is_open(text) from public;
grant execute on function public.form_is_open(text) to anon, authenticated;

-- The only way in from outside: checks the link, the size, the names, the
-- photo folders and a rate limit, then files the submission for Liora.
create or replace function public.submit_profile(
  t text, p jsonb, photos text[], by_who text, by_name text, by_contact text
) returns void language plpgsql security definer set search_path = public as $$
declare
  owner uuid;
begin
  select owner_id into owner from public.settings where form_token::text = t and form_enabled;
  if owner is null then raise exception 'This form is not open'; end if;
  if length(p::text) > 20000 then raise exception 'Too long'; end if;
  if coalesce(trim(p->>'first_name'), '') = '' or coalesce(trim(p->>'surname'), '') = '' then
    raise exception 'First name and surname are needed';
  end if;
  if by_who is not null and by_who not in ('single','parent','other') then raise exception 'Bad value'; end if;
  if (select count(*) from public.submissions where owner_id = owner and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Too many submissions right now. Please try again later.';
  end if;
  if photos is not null and (
    coalesce(array_length(photos, 1), 0) > 6
    or exists (select 1 from unnest(photos) x where x not like t || '/%')
  ) then
    raise exception 'Bad photos';
  end if;
  insert into public.submissions (owner_id, payload, photo_paths, submitted_by, submitter_name, submitter_contact)
  values (owner, p, photos, by_who, left(by_name, 200), left(by_contact, 200));
end $$;
revoke all on function public.submit_profile(text, jsonb, text[], text, text, text) from public;
grant execute on function public.submit_profile(text, jsonb, text[], text, text, text) to anon, authenticated;

-- Photos sent with the form: anyone with an open link may add (never read);
-- Liora may read and delete the ones attached to her submissions.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('submissions', 'submissions', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

drop policy if exists "form photos upload" on storage.objects;
create policy "form photos upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'submissions' and public.form_is_open((storage.foldername(name))[1]));

drop policy if exists "form photos owner" on storage.objects;
create policy "form photos owner" on storage.objects
  for select to authenticated
  using (bucket_id = 'submissions' and exists (
    select 1 from public.submissions s where s.owner_id = auth.uid() and name = any (s.photo_paths)
  ));

drop policy if exists "form photos owner delete" on storage.objects;
create policy "form photos owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'submissions' and exists (
    select 1 from public.submissions s where s.owner_id = auth.uid() and name = any (s.photo_paths)
  ));

-- ---------------------------------------------------------------
-- More about each person (December 2026)
-- ---------------------------------------------------------------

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

-- ---------------------------------------------------------------
-- Update links: send someone their own form (December 2026)
-- ---------------------------------------------------------------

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

-- ---------------------------------------------------------------
-- Share a profile with a potential match (December 2026)
-- ---------------------------------------------------------------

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
