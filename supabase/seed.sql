-- =====================================================================
-- Demo seed data: one mess + ~14 days of fake feedback.
-- Run AFTER 0001_init.sql, in Supabase → SQL Editor.
-- Safe to re-run: it wipes the demo mess's feedback first.
--
-- Story baked into the data (so demos have something to talk about):
--   * Ratings slowly improve over the 2 weeks.
--   * Dinner 2 days ago was bad: dal far too salty.
--   * One urgent report: a stone found in the rice.
-- =====================================================================

insert into public.messes (id, name, qr_code)
values ('00000000-0000-0000-0000-00000000a001', 'AR Hostels Mess', 'demo')
on conflict (id) do nothing;

delete from public.feedback where mess_id = '00000000-0000-0000-0000-00000000a001';

do $$
declare
  v_mess  uuid := '00000000-0000-0000-0000-00000000a001';
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_date  date;
  v_meal  public.meal_type;
  v_start time;
  v_base  numeric;
  v_n     int;
  v_r     int;
  v_tags  text[];
  v_msg   text;
  v_status public.feedback_status;
  v_reply text;

  common_tags text[] := array['Too salty','Too spicy','Cold food','Undercooked','Ran out of food','Long queue'];
  bad_msgs text[] := array[
    'Dal was too salty again',
    'Rice was undercooked, still hard in the middle',
    'Food was cold by the time I got to the counter',
    'Paneer ran out by 1:30, late lab students got nothing',
    'Too much oil in the sabzi',
    'Roti was hard and cold',
    'Curd was sour today',
    'Queue took almost 20 minutes',
    'Plates were still greasy after washing',
    'Sabzi was way too spicy, could not eat it',
    'Same aloo sabzi 4 days in a row',
    'Tea was lukewarm'
  ];
  ok_msgs text[] := array[
    'Average, nothing special',
    'Okay but portions of dal were small',
    'Taste was fine, rotis could be hotter',
    'Decent, please add more salad'
  ];
  good_msgs text[] := array[
    'Paneer butter masala was really good',
    'Loved the kheer today',
    'Rotis were soft and hot, thanks!',
    'Poha was great this morning',
    'Rajma chawal was amazing',
    'Clean plates and quick service today',
    'Aloo paratha with curd, perfect breakfast'
  ];
begin
  for d in 0..13 loop
    v_date := v_today - d;

    foreach v_meal in array array['breakfast','lunch','dinner']::public.meal_type[] loop
      v_start := case v_meal when 'breakfast' then time '07:30'
                             when 'lunch'     then time '12:30'
                             else                  time '19:50' end;
      -- skip today's meals that haven't been served yet
      if v_date + v_start > (now() at time zone 'Asia/Kolkata') then continue; end if;
      -- breakfast usually best, dinner usually worst; slow improvement over time
      v_base := case v_meal when 'breakfast' then 3.9 when 'lunch' then 3.5 else 3.2 end - d * 0.04;
      if d = 2 and v_meal = 'dinner' then v_base := 2.0; end if;

      v_n := 18 + floor(random() * 28)::int;  -- 18..45 responses per meal

      for i in 1..v_n loop
        v_r := greatest(1, least(5, round(v_base + (random() - 0.5) * 2.4)::int));

        -- quick tags: more likely on low ratings
        v_tags := '{}';
        if d = 2 and v_meal = 'dinner' and random() < 0.7 then
          v_tags := array['Too salty'];
        elsif v_r <= 2 then
          v_tags := array[common_tags[1 + floor(random() * 6)::int]];
          if random() < 0.35 then
            v_tags := v_tags || common_tags[1 + floor(random() * 6)::int];
          end if;
        elsif v_r = 3 and random() < 0.4 then
          v_tags := array[common_tags[1 + floor(random() * 6)::int]];
        end if;
        select coalesce(array_agg(distinct x), '{}') into v_tags from unnest(v_tags) x;

        -- optional message (~35% of people write one)
        v_msg := null;
        if random() < 0.35 then
          if d = 2 and v_meal = 'dinner' then
            v_msg := (array['Dal was extremely salty, inedible','Who put so much salt in the dal??','Dal too salty, had to skip it'])[1 + floor(random() * 3)::int];
          elsif v_r <= 2 then v_msg := bad_msgs[1 + floor(random() * array_length(bad_msgs, 1))::int];
          elsif v_r = 3 then v_msg := ok_msgs[1 + floor(random() * array_length(ok_msgs, 1))::int];
          else               v_msg := good_msgs[1 + floor(random() * array_length(good_msgs, 1))::int];
          end if;
        end if;

        -- older feedback has mostly been handled by staff
        v_reply := null;
        if d >= 3 then
          v_status := (array['acknowledged','in_progress','resolved','resolved']::public.feedback_status[])[1 + floor(random() * 4)::int];
          if v_r <= 2 and random() < 0.3 then v_reply := 'Thanks, we have spoken to the cook about this.'; end if;
        elsif d >= 1 then
          v_status := (array['new','new','acknowledged']::public.feedback_status[])[1 + floor(random() * 3)::int];
        else
          v_status := 'new';
        end if;

        insert into public.feedback (
          mess_id, meal_date, meal, overall_rating,
          taste, quantity, hygiene, temperature, service,
          tags, message, is_urgent, status, admin_reply, replied_at, created_at
        ) values (
          v_mess, v_date, v_meal, v_r,
          case when random() < 0.6 then greatest(1, least(5, v_r + floor(random() * 3)::int - 1)) end,
          case when random() < 0.5 then greatest(1, least(5, v_r + floor(random() * 3)::int - 1)) end,
          case when random() < 0.5 then greatest(1, least(5, v_r + floor(random() * 3)::int - 1)) end,
          case when random() < 0.5 then greatest(1, least(5, v_r + floor(random() * 3)::int - 1)) end,
          case when random() < 0.4 then greatest(1, least(5, v_r + floor(random() * 3)::int - 1)) end,
          v_tags, v_msg, false, v_status, v_reply,
          case when v_reply is not null then now() end,
          ((v_date + v_start + random() * interval '100 minutes') at time zone 'Asia/Kolkata')
        );
      end loop;
    end loop;
  end loop;

  -- one urgent report yesterday at lunch
  insert into public.feedback (mess_id, meal_date, meal, overall_rating, hygiene, tags, message, is_urgent, status, created_at)
  values (v_mess, v_today - 1, 'lunch', 1, 1, array['Foreign object found'],
          'Found a small stone in the rice, nearly broke my tooth', true, 'new',
          ((v_today - 1 + time '13:05') at time zone 'Asia/Kolkata'));
end $$;

-- Quick check: responses per day
select meal_date, count(*) as responses, round(avg(overall_rating), 2) as avg_rating
from public.feedback
where mess_id = '00000000-0000-0000-0000-00000000a001'
group by meal_date order by meal_date desc;
