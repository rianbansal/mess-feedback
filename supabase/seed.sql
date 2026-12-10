-- =====================================================================
-- Demo seed data. Run AFTER 0001_init.sql, in Supabase → SQL Editor.
-- Safe to re-run: it removes the previous demo data first.
--
--   * 2 messes, 3 QR codes (two for AR Hostels Mess, one for Mega Mess)
--   * 80 demo students (emails @demo.nitj.ac.in, which can't receive
--     mail, so nobody can log in as them)
--   * ~14 days of reviews with a story: slow improvement, a very salty
--     dinner 2 days ago, and one urgent "stone in the rice" report
-- =====================================================================

-- Previous demo data (cascades to users and reviews)
delete from auth.users where email like '%@demo.nitj.ac.in';

insert into public.messes (id, name, location) values
  ('00000000-0000-0000-0000-00000000a001', 'AR Hostels Mess', 'Near Boys Hostel 7'),
  ('00000000-0000-0000-0000-00000000a002', 'Mega Mess', 'Mega Hostel ground floor')
on conflict (id) do nothing;

insert into public.qr_codes (mess_id, code, label) values
  ('00000000-0000-0000-0000-00000000a001', 'demo',      'Tables, row A'),
  ('00000000-0000-0000-0000-00000000a001', 'demo-2',    'Tables, row B (backup)'),
  ('00000000-0000-0000-0000-00000000a002', 'demo-mega', 'Entrance')
on conflict (code) do nothing;

do $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_messes uuid[] := array['00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a002']::uuid[];
  v_students uuid[];
  v_picked uuid[];
  v_date date; v_meal public.meal_type; v_start time; v_base numeric;
  v_n_a int; v_n_b int; v_mess uuid; v_r int; v_tags text[]; v_msg text;
  v_status public.review_status; v_reply text; v_uid uuid;

  common_tags text[] := array['Too salty','Too spicy','Cold food','Undercooked','Ran out of food','Long queue'];
  bad_msgs text[] := array[
    'Dal was too salty again', 'Rice was undercooked, still hard in the middle',
    'Food was cold by the time I got to the counter', 'Paneer ran out by 1:30, late lab students got nothing',
    'Too much oil in the sabzi', 'Roti was hard and cold', 'Curd was sour today',
    'Queue took almost 20 minutes', 'Plates were still greasy after washing',
    'Sabzi was way too spicy, could not eat it', 'Same aloo sabzi 4 days in a row', 'Tea was lukewarm'];
  ok_msgs text[] := array['Average, nothing special', 'Okay but portions of dal were small',
    'Taste was fine, rotis could be hotter', 'Decent, please add more salad'];
  good_msgs text[] := array['Paneer butter masala was really good', 'Loved the kheer today',
    'Rotis were soft and hot, thanks!', 'Poha was great this morning', 'Rajma chawal was amazing',
    'Clean plates and quick service today', 'Aloo paratha with curd, perfect breakfast'];
begin
  -- 80 demo students
  for i in 1..80 loop
    v_uid := gen_random_uuid();
    insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
    values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            format('student%s@demo.nitj.ac.in', lpad(i::text, 2, '0')), now());
    insert into public.users (id, email, role, roll_no)
    values (v_uid, format('student%s@demo.nitj.ac.in', lpad(i::text, 2, '0')), 'student',
            (22103000 + i)::text);
  end loop;
  select array_agg(id) into v_students from public.users where email like '%@demo.nitj.ac.in';

  for d in 0..13 loop
    v_date := v_today - d;
    foreach v_meal in array array['breakfast','lunch','dinner']::public.meal_type[] loop
      v_start := case v_meal when 'breakfast' then time '07:30' when 'lunch' then time '12:30' else time '19:50' end;
      if v_date + v_start > (now() at time zone 'Asia/Kolkata') then continue; end if;  -- not served yet

      -- different students each meal; some eat at AR, some at Mega
      v_n_a := 18 + floor(random() * 25)::int;   -- 18..42
      v_n_b := 8 + floor(random() * 15)::int;    -- 8..22
      select array_agg(s) into v_picked
      from (select s from unnest(v_students) s order by random() limit v_n_a + v_n_b) x;

      for i in 1..array_length(v_picked, 1) loop
        v_mess := case when i <= v_n_a then v_messes[1] else v_messes[2] end;
        v_base := case v_meal when 'breakfast' then 3.9 when 'lunch' then 3.5 else 3.2 end
                  - d * 0.04 - case when v_mess = v_messes[2] then 0.3 else 0 end;
        if d = 2 and v_meal = 'dinner' and v_mess = v_messes[1] then v_base := 2.0; end if;
        v_r := greatest(1, least(5, round(v_base + (random() - 0.5) * 2.4)::int));

        v_tags := '{}';
        if d = 2 and v_meal = 'dinner' and v_mess = v_messes[1] and random() < 0.7 then
          v_tags := array['Too salty'];
        elsif v_r <= 2 then
          v_tags := array[common_tags[1 + floor(random() * 6)::int]];
          if random() < 0.35 then v_tags := v_tags || common_tags[1 + floor(random() * 6)::int]; end if;
        elsif v_r = 3 and random() < 0.4 then
          v_tags := array[common_tags[1 + floor(random() * 6)::int]];
        end if;
        select coalesce(array_agg(distinct x), '{}') into v_tags from unnest(v_tags) x;

        v_msg := null;
        if random() < 0.35 then
          if d = 2 and v_meal = 'dinner' and v_mess = v_messes[1] then
            v_msg := (array['Dal was extremely salty, inedible','Who put so much salt in the dal??','Dal too salty, had to skip it'])[1 + floor(random() * 3)::int];
          elsif v_r <= 2 then v_msg := bad_msgs[1 + floor(random() * array_length(bad_msgs, 1))::int];
          elsif v_r = 3 then v_msg := ok_msgs[1 + floor(random() * array_length(ok_msgs, 1))::int];
          else v_msg := good_msgs[1 + floor(random() * array_length(good_msgs, 1))::int];
          end if;
        end if;

        v_reply := null;
        if d >= 3 then
          v_status := (array['acknowledged','in_progress','resolved','resolved']::public.review_status[])[1 + floor(random() * 4)::int];
          if v_r <= 2 and random() < 0.3 then v_reply := 'Thanks, we have spoken to the cook about this.'; end if;
        elsif d >= 1 then
          v_status := (array['new','new','acknowledged']::public.review_status[])[1 + floor(random() * 3)::int];
        else
          v_status := 'new';
        end if;

        insert into public.reviews (user_id, mess_id, meal_date, meal, overall_rating,
          taste, quantity, hygiene, temperature, service, tags, message, status, admin_reply, replied_at, created_at)
        values (v_picked[i], v_mess, v_date, v_meal, v_r,
          case when random() < 0.6 then greatest(1, least(5, v_r + floor(random() * 3)::int - 1)) end,
          case when random() < 0.5 then greatest(1, least(5, v_r + floor(random() * 3)::int - 1)) end,
          case when random() < 0.5 then greatest(1, least(5, v_r + floor(random() * 3)::int - 1)) end,
          case when random() < 0.5 then greatest(1, least(5, v_r + floor(random() * 3)::int - 1)) end,
          case when random() < 0.4 then greatest(1, least(5, v_r + floor(random() * 3)::int - 1)) end,
          v_tags, v_msg, v_status, v_reply,
          case when v_reply is not null then now() end,
          ((v_date + v_start + random() * interval '100 minutes') at time zone 'Asia/Kolkata'));
      end loop;
    end loop;
  end loop;

  -- One urgent report yesterday at lunch (AR), from a student who didn't review that meal
  insert into public.reviews (user_id, mess_id, meal_date, meal, overall_rating, hygiene, tags, message, is_urgent, created_at)
  select s, v_messes[1], v_today - 1, 'lunch', 1, 1, array['Foreign object found'],
         'Found a small stone in the rice, nearly broke my tooth', true,
         ((v_today - 1 + time '13:05') at time zone 'Asia/Kolkata')
  from unnest(v_students) s
  where not exists (select 1 from public.reviews r where r.user_id = s and r.meal_date = v_today - 1 and r.meal = 'lunch')
  limit 1;
end $$;

-- Quick check
select m.name, count(r.*) as reviews, round(avg(r.overall_rating), 2) as avg_rating
from public.messes m left join public.reviews r on r.mess_id = m.id
group by m.name order by m.name;
