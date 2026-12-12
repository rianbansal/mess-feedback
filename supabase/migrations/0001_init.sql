-- =====================================================================
-- Mess Feedback: database schema (v3: students exist only inside reviews)
-- Paste this whole file into Supabase → SQL Editor → Run.
--
-- Main tables:   users (staff + admins only) · messes · reviews
-- Helper tables: qr_codes (several per mess) · identity_reveals (audit log)
--
-- Who sees what (enforced by Postgres, not just the UI):
--   student → no row anywhere except their reviews. Logs in with Supabase
--             Auth (email code); our server writes and reads their reviews.
--             Who wrote a review is stored ENCRYPTED with a key the database
--             never sees (IDENTITY_KEY in the app's environment).
--   staff   → reviews of the messes they're assigned to, WITHOUT who wrote them
--   admin   → everything; can reveal who wrote a specific review, and every
--             reveal is logged with a reason
-- =====================================================================

-- ---------- Enums ----------
create type public.user_role as enum ('staff', 'admin');
create type public.meal_type as enum ('breakfast', 'lunch', 'dinner');
create type public.review_status as enum ('new', 'acknowledged', 'in_progress', 'resolved');

-- Helper functions live in a schema the public API doesn't expose.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------- 1. users ----------
-- Staff and admins only. `id` is the Supabase Auth user id. Students have
-- no row here: a login without a row is a student.
create table public.users (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null unique,
  role        public.user_role not null default 'staff',
  full_name   text check (char_length(full_name) <= 100),
  mess_ids    uuid[] not null default '{}',                     -- staff: messes they manage
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------- 2. messes ----------
create table public.messes (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (char_length(name) between 2 and 80),
  location    text check (char_length(location) <= 120),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- QR codes printed on the tables. A mess can have several (backups for a
-- torn or faded print); each can be switched off on its own if it leaks.
create table public.qr_codes (
  id          uuid primary key default gen_random_uuid(),
  mess_id     uuid not null references public.messes (id) on delete cascade,
  code        text not null unique check (code ~ '^[a-z0-9-]{4,40}$'),
  label       text check (char_length(label) <= 60),          -- e.g. "Table row A"
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);
create index qr_codes_mess_idx on public.qr_codes (mess_id);

-- ---------- 3. reviews ----------
-- author_enc:  {email, roll} sealed with AES-256-GCM by the app. Unreadable
--               without IDENTITY_KEY, which never reaches the database.
-- author_hash: keyed HMAC of the email. Same student → same hash, so the
--               server can enforce one review per meal and allow edits, but
--               the hash can't be turned back into an email without the key.
create table public.reviews (
  id               uuid primary key default gen_random_uuid(),
  author_hash      text not null check (char_length(author_hash) between 1 and 128),
  author_enc       text not null check (char_length(author_enc) <= 1000),
  mess_id          uuid not null references public.messes (id) on delete cascade,
  meal_date        date not null,                        -- service date in IST
  meal             public.meal_type not null,
  overall_rating   smallint not null check (overall_rating between 1 and 5),
  taste            smallint check (taste between 1 and 5),
  quantity         smallint check (quantity between 1 and 5),
  hygiene          smallint check (hygiene between 1 and 5),
  temperature      smallint check (temperature between 1 and 5),
  service          smallint check (service between 1 and 5),
  tags             text[] not null default '{}' check (
                     tags <@ array[
                       'Too salty', 'Too spicy', 'Cold food', 'Undercooked',
                       'Ran out of food', 'Foreign object found',
                       'Unclean utensils', 'Long queue'
                     ]::text[]
                   ),
  message          text check (char_length(message) <= 500),
  message_flagged  boolean not null default false,
  is_urgent        boolean not null default false,
  status           public.review_status not null default 'new',
  admin_reply      text check (char_length(admin_reply) <= 500),
  replied_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- One review per student per meal (whichever mess they ate at).
  unique (author_hash, meal_date, meal)
);
create index reviews_mess_date_idx on public.reviews (mess_id, meal_date desc, meal);
create index reviews_open_idx      on public.reviews (status) where status <> 'resolved';
create index reviews_created_idx   on public.reviews (created_at desc);

-- Audit log: every time an admin looks up who wrote a review.
create table public.identity_reveals (
  id          bigint generated always as identity primary key,
  review_id   uuid references public.reviews (id) on delete set null,
  admin_id    uuid references public.users (id) on delete set null,
  reason      text not null check (char_length(reason) between 5 and 300),
  created_at  timestamptz not null default now()
);

-- ---------- Triggers ----------
create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger reviews_touch before update on public.reviews
  for each row execute function private.touch_updated_at();

-- Staff/admin logins (any email domain) are created by an admin through our
-- server, which first puts the email on this short-lived invite list.
-- RLS on + no grants = only the server's secret key can touch it.
create table public.staff_invites (
  email       text primary key,
  created_at  timestamptz not null default now()
);
alter table public.staff_invites enable row level security;
revoke all on public.staff_invites from anon, authenticated;

-- Only college emails may sign themselves up (students). Anyone else must be
-- on the invite list (or marked staff/admin in app_metadata, which users
-- cannot set themselves).
create function private.guard_new_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.raw_app_meta_data ->> 'role', '') not in ('staff', 'admin')
     and not exists (select 1 from public.staff_invites where email = lower(new.email))
     and (new.email is null or new.email !~* '@([a-z0-9-]+\.)*nitj\.ac\.in$') then
    raise exception 'Only @nitj.ac.in email addresses can sign up';
  end if;
  return new;
end;
$$;
create trigger guard_new_auth_user before insert on auth.users
  for each row execute function private.guard_new_auth_user();

-- ---------- Helper functions for RLS ----------
create function private.my_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.users where id = (select auth.uid()) and is_active;
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() = 'admin', false);
$$;

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() = 'staff', false);
$$;

create function private.my_mess_ids() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select mess_ids from public.users where id = (select auth.uid()) and is_active),
    '{}'
  );
$$;

revoke all on all functions in schema private from public, anon;
grant execute on function private.my_role(), private.is_admin(), private.is_staff(), private.my_mess_ids()
  to authenticated;

-- ---------- Row Level Security ----------
alter table public.users            enable row level security;
alter table public.messes           enable row level security;
alter table public.qr_codes         enable row level security;
alter table public.reviews          enable row level security;
alter table public.identity_reveals enable row level security;

-- users
create policy "see own profile; admin sees everyone" on public.users
  for select to authenticated using (id = (select auth.uid()) or private.is_admin());
create policy "admin edits users" on public.users
  for update to authenticated using (private.is_admin()) with check (private.is_admin());

-- messes
create policy "staff see their messes; admin sees all" on public.messes
  for select to authenticated
  using (private.is_admin() or (private.is_staff() and id = any (private.my_mess_ids())));
create policy "admin manages messes" on public.messes
  for all to authenticated using (private.is_admin()) with check (private.is_admin());

-- qr_codes (admin only)
create policy "admin manages qr codes" on public.qr_codes
  for all to authenticated using (private.is_admin()) with check (private.is_admin());

-- reviews (students never read them through the API; our server does)
create policy "staff their messes; admin all" on public.reviews
  for select to authenticated
  using (private.is_admin() or (private.is_staff() and mess_id = any (private.my_mess_ids())));
create policy "staff and admin update status" on public.reviews
  for update to authenticated
  using (private.is_admin() or (private.is_staff() and mess_id = any (private.my_mess_ids())))
  with check (private.is_admin() or (private.is_staff() and mess_id = any (private.my_mess_ids())));

-- identity_reveals (admin reads; rows are only written by reveal_review_author)
create policy "admin reads reveal log" on public.identity_reveals
  for select to authenticated using (private.is_admin());

-- ---------- Table privileges (a second lock on top of RLS) ----------
-- Supabase grants everything to anon/authenticated by default; take it back.
revoke all on public.users, public.messes, public.qr_codes, public.reviews, public.identity_reveals
  from anon, authenticated;

grant select on public.messes, public.qr_codes, public.identity_reveals to authenticated;
grant select (id, email, role, full_name, mess_ids, is_active) on public.users to authenticated;
grant update (full_name, role, mess_ids, is_active) on public.users to authenticated;   -- RLS: admin only
grant insert, update, delete on public.messes, public.qr_codes to authenticated;         -- RLS: admin only

-- reviews: every column EXCEPT author_hash / author_enc is readable. Nobody
-- (not even an admin) can read them through the API; the only way is
-- reveal_review_author() below, which logs it. Even then the database hands
-- back ciphertext, which only our server can open.
grant select (id, mess_id, meal_date, meal, overall_rating, taste, quantity, hygiene, temperature,
              service, tags, message, message_flagged, is_urgent, status, admin_reply, replied_at,
              created_at, updated_at)
  on public.reviews to authenticated;
-- Staff/admin may change ONLY these. Students write reviews through our server.
grant update (status, admin_reply, replied_at) on public.reviews to authenticated;

-- ---------- Reveal who wrote a review (admin only, logged) ----------
-- Logs the look-up, then returns the sealed author for the server to open.
create function public.reveal_review_author(p_review_id uuid, p_reason text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_enc text;
begin
  if not private.is_admin() then
    raise exception 'Only admins can reveal who wrote a review';
  end if;
  if char_length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Please give a reason (at least 5 characters)';
  end if;

  select author_enc into v_enc from public.reviews where id = p_review_id;
  if v_enc is null then
    raise exception 'Review not found';
  end if;

  insert into public.identity_reveals (review_id, admin_id, reason)
  values (p_review_id, (select auth.uid()), trim(p_reason));
  return v_enc;
end;
$$;
revoke all on function public.reveal_review_author(uuid, text) from public, anon;
grant execute on function public.reveal_review_author(uuid, text) to authenticated;

-- ---------- Finding an existing login by email (server only) ----------
-- Used at student login (to check the roll no already tied to an email) and
-- when an admin adds staff whose email already has a login (e.g. a student
-- account). Only the server's secret key may call it.
create function public.auth_user_id_by_email(p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1;
$$;
revoke all on function public.auth_user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.auth_user_id_by_email(text) to service_role;

-- ---------- Dashboard views (RLS still applies: security_invoker) ----------
create view public.meal_stats with (security_invoker = true) as
select
  mess_id,
  meal_date,
  meal,
  count(*)::int                          as responses,
  sum(overall_rating)::int               as rating_sum,
  count(*) filter (where overall_rating <= 2)::int as low_count,
  coalesce(sum(taste), 0)::int           as taste_sum,       count(taste)::int       as taste_n,
  coalesce(sum(quantity), 0)::int        as quantity_sum,    count(quantity)::int    as quantity_n,
  coalesce(sum(hygiene), 0)::int         as hygiene_sum,     count(hygiene)::int     as hygiene_n,
  coalesce(sum(temperature), 0)::int     as temperature_sum, count(temperature)::int as temperature_n,
  coalesce(sum(service), 0)::int         as service_sum,     count(service)::int     as service_n,
  count(*) filter (where is_urgent)::int as urgent_count
from public.reviews
group by mess_id, meal_date, meal;

create view public.tag_counts with (security_invoker = true) as
select r.mess_id, r.meal_date, r.meal, t.tag, count(*)::int as count
from public.reviews r
cross join lateral unnest(r.tags) as t(tag)
group by r.mess_id, r.meal_date, r.meal, t.tag;

revoke all on public.meal_stats, public.tag_counts from anon, authenticated;
grant select on public.meal_stats, public.tag_counts to authenticated;
