# 🍽️ Mess Feedback: NIT Jalandhar

Students rate each mess meal in **under 15 seconds** by scanning a QR code on the table. No login, fully anonymous. The mess committee sees what went wrong today, and what to fix, on one dashboard.

> **Status:** Phase 1 (MVP) built. Phase 2 (AI summaries, menu, alerts) and Phase 3 (charts, exports, staff management) are next.

---

## Problem → Solution → Impact

**Problem.** Our mess serves ~500 students three meals a day with no way to give feedback. Complaints got lost in WhatsApp groups and corridor conversations. The mess staff never saw a clear picture, and students assumed nothing would change.

**Solution.** A mobile-first web app that runs in the browser on the cheapest phones and on slow mess Wi-Fi:

- **QR code on every table.** Scan it and the current meal is already selected. Tap stars, tap issue chips ("Too salty", "Cold food"), done.
- **Anonymous by design.** There are no accounts. Feedback is stored with *no identity at all*, and duplicate prevention uses a one-way hash that no human account can read. This is enforced by Postgres row-level security, not just hidden in the UI.
- **Admin dashboard.** Urgent issues (foreign objects, hygiene, sickness) at the top, today's rating per meal compared with last week, top complaints, and a filterable feedback list where staff move each issue from *New → Acknowledged → In progress → Resolved* and reply.
- *(Phase 2)* **AI summary.** Claude turns hundreds of responses into a short, prioritised list of issues with practical fixes.

**Impact.** *(fill in after launch)*

- `___` responses in the first month from `___` students
- Average rating went from `___` to `___`
- `___` issues marked resolved; top fix: `___`

---

## Screenshots

| Student form (phone) | Admin overview | Feedback list |
| --- | --- | --- |
| ![Student form](docs/screenshots/student-form.png) | ![Overview](docs/screenshots/admin-overview.png) | ![Feedback list](docs/screenshots/admin-feedback.png) |

*(Take these after setup and save them in `docs/screenshots/`.)*

---

## How privacy works

```
Phone ──scan QR──▶ /q/<code>  sets 2 cookies: which mess + a random device id
Phone ──submit───▶ Server Action (Next.js server, holds the secret key)
                     ├─ feedback          ← ratings, tags, message. NO identity column
                     └─ submission_locks  ← HMAC(device id) + meal, for "one per meal"
Staff ──login────▶ Dashboard (Supabase Auth). RLS allows reading feedback,
                     but submission_locks has RLS with zero policies → unreadable.
                     Column grants: staff can change only status + reply.
```

- Messages are cleaned before saving: abusive words are masked, and phone numbers and emails are removed.
- **Trade-off of "no login":** someone who clears their cookies or uses incognito could submit twice. The QR code (which is rotatable) keeps out random internet traffic, and Phase 2's AI summary down-weights repeated rants. For a mess feedback tool this is an acceptable trade for 10-second, login-free feedback.

---

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| App | Next.js 16 (App Router) + TypeScript | Server Components send very little JavaScript to phones |
| Styling | Tailwind CSS 4 | No CSS files to manage; tiny output |
| Database + auth | Supabase (Postgres, Auth, RLS) | Free tier, and privacy is enforced inside the database |
| AI *(Phase 2)* | Anthropic Claude (`claude-haiku-5-5`) | Fast and cheap for summarising |
| Hosting | Vercel (free) | Deploys on every `git push` |

## Folder structure

```
mess-feedback/
├── supabase/
│   ├── migrations/0001_init.sql   # tables, RLS policies, dashboard views
│   ├── migrations/0002_harden.sql # fixes from Supabase's security advisor
│   └── seed.sql                   # demo mess + 14 days of fake feedback
├── src/
│   ├── proxy.ts                   # refreshes admin login, guards /admin
│   ├── app/
│   │   ├── page.tsx               # student feedback page
│   │   ├── actions.ts             # submitFeedback (server action)
│   │   ├── q/[code]/route.ts      # QR entry point
│   │   └── admin/
│   │       ├── actions.ts         # sign in/out, update status & reply
│   │       ├── login/             # staff login
│   │       └── (dashboard)/       # auth-checked layout, overview, feedback list
│   ├── components/
│   │   ├── FeedbackForm.tsx       # the student form (client component)
│   │   ├── Star.tsx
│   │   └── admin/StatusForm.tsx
│   └── lib/
│       ├── constants.ts           # tags, categories, statuses
│       ├── meals.ts               # meal timings + "which meal is now" (IST)
│       ├── moderation.ts          # profanity / personal-data masking, urgency
│       ├── device.ts              # cookie names + device hashing
│       ├── stats.ts               # averages for the dashboard
│       └── supabase/              # server (RLS) and service (secret key) clients
└── .env.example
```

---

## Setup (about 20 minutes)

### 1. Install Node.js

Install the LTS version from <https://nodejs.org>, then check it worked:

```bash
node -v
```

### 2. Create a Supabase project

1. Sign up at <https://supabase.com> (free; "Continue with GitHub" is easiest).
2. **New project** → name it `mess-feedback`, choose the **Mumbai (ap-south-1)** region, and set a database password (save it in a password manager).
3. Open **SQL Editor** → **New query**, paste all of `supabase/migrations/0001_init.sql`, then click **Run**. Do the same with `0002_harden.sql`.
4. New query again → paste `supabase/seed.sql` → **Run**. You should see 14 rows of daily averages.

### 3. Create the admin account

1. **Authentication → Users → Add user → Create new user**: email `arhostels@nitj.ac.in`, a strong password, and tick **Auto Confirm User**.
2. In the SQL Editor, make that account the super admin:

   ```sql
   insert into public.staff (user_id, full_name, role)
   select id, 'Mess Committee', 'super_admin' from auth.users where email = 'arhostels@nitj.ac.in';
   ```

3. **Authentication → Sign In / Providers → turn off "Allow new users to sign up".** Only accounts you add by hand can exist.

### 4. Environment variables

Copy the template, then fill it in from Supabase → **Project Settings → API Keys**:

```bash
cp .env.example .env.local
```

| Variable | Where to find it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → Data API → Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | API Keys → Publishable key (`sb_publishable_…`) |
| `SUPABASE_SECRET_KEY` | API Keys → Secret key (`sb_secret_…`). **Never share or commit this.** |
| `DEVICE_HASH_SECRET` | Any long random string. Generate one with `openssl rand -hex 32` |

### 5. Run it

```bash
npm install
```

```bash
npm run dev
```

- Student side: open <http://localhost:3000/q/demo>. This is what a QR scan does.
- Admin side: open <http://localhost:3000/admin> and log in as `arhostels@nitj.ac.in`.

### 6. Deploy to Vercel

1. Push the project to a GitHub repository.
2. At <https://vercel.com>, sign up with GitHub → **Add New → Project** → import the repository.
3. Add the same 4 environment variables → **Deploy**.

### 7. Make the QR codes

1. Choose a secret code for the mess (don't use `demo` in production):

   ```sql
   update public.messes set qr_code = 'ar-' || substr(md5(random()::text), 1, 10) returning qr_code;
   ```

2. Turn `https://<your-app>.vercel.app/q/<that-code>` into a QR code with any free generator, print it, and tape it to the tables.
3. To rotate (if the link leaks), run the SQL again and reprint.

---

## Meal timings (IST)

| Meal | Time | Feedback opens |
| --- | --- | --- |
| Breakfast | 7:30–9:30 | 7:15 |
| Lunch | 12:30–2:00 | 12:15 |
| Dinner | 7:50–9:30 | 7:35 |

A meal stays open for the rest of the day. Between midnight and 7:15 am, students rate the previous day's meals. Change the timings in `src/lib/meals.ts`.

## Roadmap

- [x] **Phase 1:** QR entry, anonymous feedback (stars, categories, tags, message), one submission per meal with a 2-hour edit window, abuse masking, admin login, overview stats, filterable feedback list with status and reply
- [ ] **Phase 2:** Claude AI summaries (per meal + weekly digest), weekly menu + dish ratings, "You said, We did" feed, urgent email alerts
- [ ] **Phase 3:** trend charts, CSV/PDF export, staff management, photo upload, portfolio analytics
