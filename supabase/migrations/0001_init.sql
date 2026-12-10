-- =====================================================================
-- Mess Feedback: Phase 1 schema
-- Paste this whole file into Supabase → SQL Editor → Run.
--
-- Privacy design (the important bit):
--   * Students never log in and never talk to the database directly.
--     Their feedback goes through our Next.js server.
--   * The `feedback` table contains NO identity at all.
--   * The only link between a phone and a feedback row lives in
--     `submission_locks`, which has RLS on and zero policies, so no logged-in
--     user (not even the super admin) can read it. Only our server, using the
--     secret key, can, and it only uses it to stop duplicate submissions.
-- =====================================================================

-- ---------- Enums ----------
create type public.meal_type as enum ('breakfast', 'lunch', 'dinner');
create type public.feedback_status as enum ('new', 'acknowledged', 'in_progress', 'resolved');
create type public.staff_role as enum ('staff', 'super_admin');

-- ---------- Tables ----------

-- One row per mess. `qr_code` is the secret part of the URL printed on the
-- table QR codes (https://your-app/q/<qr_code>). Change it to rotate the QR.
create table public.messes (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  qr_code     text not null unique check (char_length(qr_code) >= 4),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Who is mess staff / super admin. Links to Supabase Auth users.
create table public.staff (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  role        public.staff_role not null default 'staff',
  created_at  timestamptz not null default now()
);

-- The feedback itself. Deliberately has no user/device column.
create table public.feedback (
  id               uuid primary key default gen_random_uuid(),
  mess_id          uuid not null references public.messes (id) on delete cascade,
  meal_date        date not null,                       -- service date in IST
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
  message_flagged  boolean not null default false,       -- profanity was masked
  is_urgent        boolean not null default false,       -- hygiene / foreign object / sickness
  status           public.feedback_status not null default 'new',
  admin_reply      text check (char_length(admin_reply) <= 500),
  replied_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index feedback_mess_date_idx on public.feedback (mess_id, meal_date desc, meal);
create index feedback_status_idx    on public.feedback (status) where status <> 'resolved';
create index feedback_created_idx   on public.feedback (created_at desc);

-- One row per (phone, mess, day, meal). The primary key IS the
-- "one submission per meal" rule, enforced by Postgres itself.
-- device_hash = HMAC(secret, random id stored in a cookie on the phone).
create table public.submission_locks (
  device_hash  text not null,
  mess_id      uuid not null references public.messes (id) on delete cascade,
  meal_date    date not null,
  meal         public.meal_type not null,
  feedback_id  uuid not null references public.feedback (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (device_hash, mess_id, meal_date, meal)
);

-- Keep updated_at fresh on every update.
create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger feedback_touch before update on public.feedback
  for each row execute function public.touch_updated_at();

-- ---------- Helper functions used by RLS ----------
-- `security definer` lets these read `staff` without tripping staff's own RLS.
create function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid()));
$$;

create function public.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff
    where user_id = (select auth.uid()) and role = 'super_admin'
  );
$$;

-- ---------- Row Level Security ----------
alter table public.messes            enable row level security;
alter table public.staff             enable row level security;
alter table public.feedback          enable row level security;
alter table public.submission_locks  enable row level security;  -- no policies = nobody

create policy "staff can read messes" on public.messes
  for select to authenticated using (public.is_staff());

create policy "super admin can manage messes" on public.messes
  for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

create policy "read own staff row, super admin reads all" on public.staff
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_super_admin());

create policy "staff can read feedback" on public.feedback
  for select to authenticated using (public.is_staff());

create policy "staff can update feedback" on public.feedback
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---------- Table privileges (a second lock on top of RLS) ----------
-- Supabase grants everything to `anon` and `authenticated` by default.
-- We take it all back and hand out only what is needed.
revoke all on public.messes, public.staff, public.feedback, public.submission_locks
  from anon, authenticated;

grant select on public.messes, public.staff, public.feedback to authenticated;
grant insert, update, delete on public.messes to authenticated;          -- RLS: super admin only
-- Staff may change ONLY these columns. Editing a student's rating or
-- message is impossible even with a hand-crafted API call.
grant update (status, admin_reply, replied_at) on public.feedback to authenticated;

-- ---------- Views for the dashboard ----------
-- security_invoker = true means the view runs with the caller's
-- permissions, so the RLS rules above still apply.

-- Per mess / day / meal totals. We store sums + counts (not averages) so the
-- app can correctly combine several days into one average.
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
from public.feedback
group by mess_id, meal_date, meal;

-- How often each quick-issue tag was used.
create view public.tag_counts with (security_invoker = true) as
select f.mess_id, f.meal_date, f.meal, t.tag, count(*)::int as count
from public.feedback f
cross join lateral unnest(f.tags) as t(tag)
group by f.mess_id, f.meal_date, f.meal, t.tag;

revoke all on public.meal_stats, public.tag_counts from anon, authenticated;
grant select on public.meal_stats, public.tag_counts to authenticated;
