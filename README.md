# 🍽️ Mess Feedback: NIT Jalandhar

Students rate each mess meal in **under 15 seconds** by scanning a QR code on the table. Mess staff see what went wrong today and fix it; the mess admin runs everything from one dashboard.

> **Status:** Phase 1 done, with student / staff / admin logins, multiple messes and backup QR codes. Phase 2 (AI summaries, menu, alerts) and Phase 3 (charts, exports) are next.

---

## Problem → Solution → Impact

**Problem.** Our mess serves ~500 students three meals a day with no way to give feedback. Complaints got lost in WhatsApp groups and corridor conversations. The mess staff never saw a clear picture, and students assumed nothing would change.

**Solution.** A mobile-first web app that runs in the browser on the cheapest phones and on slow mess Wi-Fi:

- **QR code on every table.** Scan it, and the current meal is already selected. Tap stars and issue chips ("Too salty", "Cold food"), done.
- **Verified students, honest feedback.** Students log in once with their roll number and a one-time code sent to their college email. One review per student per meal. There is no student list anywhere: who wrote a review is stored on the review itself, encrypted with a key the database never sees. Staff never see it; the admin can look up the author of a specific review only with a logged reason. Access is enforced by Postgres row-level security, not just hidden in the UI.
- **Dashboard for staff and admin.** Urgent issues (foreign objects, hygiene, sickness) at the top, today's rating per meal vs last week, top complaints, and a filterable review list where staff move each issue from *New → Acknowledged → In progress → Resolved* and reply.
- **Admin tools.** Add messes, print QR codes (with backups per mess), add staff and assign them to messes.
- *(Phase 2)* **AI summary.** Claude turns hundreds of reviews into a short, prioritised list of issues with practical fixes.

**Impact.** *(fill in after launch)*

- `___` reviews in the first month from `___` students
- Average rating went from `___` to `___`
- `___` issues marked resolved; top fix: `___`

---

## Screenshots

**Live:** <https://mess-feedback-eight.vercel.app>

### Students (on a phone)

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/student-login.jpg" width="250" alt="Student login: roll number and college email"></td>
    <td align="center"><img src="docs/screenshots/student-review.jpg" width="250" alt="Rating lunch: stars and issue chips"></td>
    <td align="center"><img src="docs/screenshots/student-done.jpg" width="250" alt="Confirmation after rating breakfast"></td>
  </tr>
  <tr>
    <td align="center"><b>1. Log in once</b><br>Roll no + college email, then a one-time code</td>
    <td align="center"><b>2. Rate the meal</b><br>Stars, quick issue chips, optional details</td>
    <td align="center"><b>3. Done</b><br>Each meal has its own colour</td>
  </tr>
</table>

### Staff & admin dashboard

![Admin overview: today meal by meal, 14-day chart, category ratings, top complaints](docs/screenshots/admin-overview.jpg)

![Reviews: filters, status, reply, logged "Reveal student"](docs/screenshots/admin-reviews.jpg)

![Messes and QR codes: add messes, one QR per table, switch off any code](docs/screenshots/admin-messes-qr.jpg)

### How it all fits together

![From one tap to a fixed problem: student rates, staff sees it, admin follows up, student sees reply](docs/screenshots/workflow.jpg)

---

## Who can do what

| | Student | Staff | Admin |
| --- | :---: | :---: | :---: |
| Log in with | roll no + college email code | email + password | email + password |
| Submit / edit (2 h) own reviews | ✅ | | |
| See reviews | own only | their assigned messes | all messes |
| See who wrote a review | | ❌ never | 🔍 one at a time, reason logged |
| Update status / reply | | ✅ their messes | ✅ |
| Add messes, QR codes, staff | | | ✅ |

## Database

Three main tables plus two small helpers ([`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)):

| Table | Holds |
| --- | --- |
| **`users`** | staff and admins only: role (`staff` / `admin`), email, name, assigned messes (staff), active/blocked. Students have no row. |
| **`messes`** | each mess: name, location, active |
| **`reviews`** | ratings, tags, message, status, reply, plus `author_enc` (encrypted roll no + email) and `author_hash` (keyed hash of the email); neither is readable through the API |
| `qr_codes` | several codes per mess, each with a label and an on/off switch |
| `identity_reveals` | audit log: which admin looked up which review's author, when, and why |

Privacy guarantees, each enforced by Postgres:

- **Encrypted authors:** the app seals `{roll no, email}` with AES-256-GCM using `IDENTITY_KEY`, which lives only in the app's environment. Someone with full database access sees ciphertext and an HMAC, not a student. The student's roll no is kept the same way in their login's `app_metadata`, so an email stays tied to the roll no it first registered.
- **Column grants:** `reviews.author_enc` / `author_hash` aren't readable by any logged-in user, admins included.
- **`reveal_review_author(review, reason)`:** the only way to see an author. It checks the caller is an admin, requires a reason, writes to `identity_reveals`, and returns the ciphertext, which only the app server can open.
- **What's still in Supabase Auth:** each student's email (needed to send login codes), not linked to any review.
- **Sign-up guard:** blocks any self sign-up that isn't `@nitj.ac.in` (including subdomains such as `@ha.nitj.ac.in`). Staff with other emails are created by an admin.
- **Message cleaning:** abusive words are masked, and phone numbers and emails are removed, before saving.

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| App | Next.js 16 (App Router) + TypeScript | Server Components send very little JavaScript to phones |
| Styling | Tailwind CSS 4 | No CSS files to manage; tiny output |
| Database + auth | Supabase (Postgres, Auth, RLS) | Free tier; privacy rules live inside the database |
| Email codes | Gmail SMTP through Supabase Auth | Free, ~500 emails/day, no domain needed |
| QR codes | `qrcode` (generated as SVG on the server) | Crisp when printed, no external service |
| AI *(Phase 2)* | Anthropic Claude (`claude-haiku-5-5`) | Fast and cheap for summarising |
| Hosting | Vercel (free) | Deploys on every `git push` |

## Folder structure

```
mess-feedback/
├── supabase/
│   ├── migrations/0001_init.sql   # tables, RLS, grants, reveal function, views
│   └── seed.sql                   # 2 messes, 3 QR codes, ~14 days of reviews from 80 fake authors
├── src/
│   ├── proxy.ts                   # keeps logins fresh, guards /admin
│   ├── app/
│   │   ├── page.tsx               # student review form
│   │   ├── actions.ts             # submitFeedback
│   │   ├── login/                 # student login: roll no + email → code
│   │   ├── q/[code]/route.ts      # QR entry point
│   │   └── admin/
│   │       ├── actions.ts         # sign in, status, reveal, messes, QR, people
│   │       ├── login/             # staff / admin login
│   │       └── (dashboard)/       # overview, reviews, messes/[id], users, account
│   ├── components/                # FeedbackForm, Star, admin/*
│   └── lib/
│       ├── auth.ts                # getSession / requireStaffOrAdmin / requireAdmin
│       ├── identity.ts            # seal / open student identity, author hash (IDENTITY_KEY)
│       ├── meals.ts               # meal timings + "which meal is now" (IST)
│       ├── moderation.ts          # abuse / personal-data masking, urgency
│       ├── validation.ts          # college email + roll number rules
│       └── supabase/              # server (RLS) and service (secret key) clients
└── .env.example
```

---

## Setup

### 1. Install Node.js and the packages

Install the LTS version from <https://nodejs.org>, then in the project folder run:

```bash
npm install
```

### 2. Create the database

1. Create a free project at <https://supabase.com> in the **Mumbai (ap-south-1)** region.
2. **SQL Editor → New query:** paste `supabase/migrations/0001_init.sql` and click **Run**. Then do the same with `supabase/seed.sql` for demo data.

### 3. Set up the email codes (Gmail)

Supabase's built-in email sends only ~2 emails an hour, which is not enough for students. Send through a Gmail account instead:

1. Create a Gmail account for the app (e.g. `nitj.mess.feedback@gmail.com`) and turn on **2-Step Verification**.
2. Go to <https://myaccount.google.com/apppasswords>, create an app password named "Supabase", and copy the 16 characters.
3. In Supabase, go to **Authentication → Emails → SMTP Settings** and turn on **Enable custom SMTP**:
   - **Sender email:** your Gmail address. **Sender name:** `Mess Feedback`
   - **Host:** `smtp.gmail.com`. **Port:** `465`
   - **Username:** your Gmail address. **Password:** the 16-character app password
4. *(Recommended)* In **Authentication → Emails → Templates**, open both **Confirm signup** and **Magic Link**. Make each email show a code (Supabase sends 6–8 digits, set under Sign In / Providers → Email → "Email OTP Length") as well as the link by putting this in the body:

   ```html
   <h2>Your Mess Feedback code</h2>
   <p>Enter this code to log in: <strong style="font-size:24px">{{ .Token }}</strong></p>
   <p>Or tap this link on the same phone: <a href="{{ .ConfirmationURL }}">Log in</a></p>
   <p>It expires in 1 hour. If you didn't ask for it, ignore this email.</p>
   ```

   The default email (with just a link) also works: the link opens `/auth/confirm`, which logs the student in. A code is more reliable, though, when Gmail opens links in a different browser.

5. In **Authentication → Rate Limits**, raise **"Rate limit for sending emails"** to about `100` per hour.
6. In **Authentication → Sign In / Providers → Email**, make sure **"Allow new users to sign up"** is **ON** (students sign up with their code; the database blocks non-college emails).
7. In **Authentication → URL Configuration**:
   - Set **Site URL** to `http://localhost:3000` (your Vercel address once deployed).
   - Under **Redirect URLs**, add `http://localhost:3000/**` (and later `https://your-app.vercel.app/**`).

### 4. Create the first admin

1. Go to **Authentication → Users → Add user → Create new user**. Enter your admin email and a strong password, and tick **Auto Confirm User**.
2. In the **SQL Editor**, run this (with your email):

   ```sql
   insert into public.users (id, email, role, full_name)
   select id, email, 'admin', 'Mess Committee' from auth.users where email = 'arhostels@nitj.ac.in'
   on conflict (id) do update set role = 'admin';
   ```

Every other staff member and admin is then added from the dashboard (**People**).

### 5. Environment variables

```bash
cp .env.example .env.local
```

| Variable | Where to find it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → Data API → Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings → API Keys → Publishable key (`sb_publishable_…`) |
| `SUPABASE_SECRET_KEY` | Project Settings → API Keys → Secret key (`sb_secret_…`). **Never share or commit this.** |
| `IDENTITY_KEY` | Generate once: `openssl rand -base64 32`. Encrypts who wrote each review. **Never share, commit or change it:** with a new key, old reviews can't be revealed and every student counts as new for the current meal. Back it up somewhere safe. |
| `NEXT_PUBLIC_SITE_URL` | *(production)* your live address, e.g. `https://mess-feedback.vercel.app`, used inside QR codes |

### 6. Run it

```bash
npm run dev
```

- **Student:** open <http://localhost:3000/q/demo> → log in with a roll number and your `@nitj.ac.in` email → enter the code.
- **Staff / admin:** open <http://localhost:3000/admin>.

### 7. Deploy to Vercel

1. Import the GitHub repository at <https://vercel.com>.
2. Add the environment variables, including `IDENTITY_KEY` (the same value as locally if you want to reveal reviews written there) and `NEXT_PUBLIC_SITE_URL`, then click **Deploy**.
3. In Supabase, go to **Authentication → URL Configuration** and set the **Site URL** to your Vercel address.

### 8. Print QR codes

In the dashboard, go to **Messes & QR**, pick a mess, click **Add QR code** for each backup you want, then **Print active codes**. If a code gets torn or its link leaks, **switch off** just that one. The others keep working.

---

## Meal timings (IST)

| Meal | Time | Reviews open |
| --- | --- | --- |
| Breakfast | 7:30–9:30 | 7:15 |
| Lunch | 12:30–2:00 | 12:15 |
| Dinner | 7:50–9:30 | 7:35 |

A meal stays open for the rest of the day. Between midnight and 7:15 am, students rate the previous day's meals. Change the timings in `src/lib/meals.ts`.

## Roadmap

- [x] **Phase 1:** QR entry, reviews (stars, categories, tags, message), 2-hour edit window, abuse masking, overview stats, filterable review list with status and reply
- [x] **Logins & roles:** student email-code login with roll no, staff / admin logins, multiple messes, backup QR codes, staff management, logged identity reveal
- [ ] **Phase 2:** Claude AI summaries (per meal + weekly digest), weekly menu + dish ratings, "You said, We did" feed, urgent email alerts
- [ ] **Phase 3:** trend charts, CSV/PDF export, photo upload, portfolio analytics
