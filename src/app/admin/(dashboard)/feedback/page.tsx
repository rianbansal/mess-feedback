import Link from "next/link";
import { redirect } from "next/navigation";
import MessFilter from "@/components/admin/MessFilter";
import RevealButton from "@/components/admin/RevealButton";
import StatusForm from "@/components/admin/StatusForm";
import { requireStaffOrAdmin } from "@/lib/auth";
import { CATEGORIES, ISSUE_TAGS, STATUSES } from "@/lib/constants";
import { MEALS, formatDate, isMeal, mealLabel } from "@/lib/meals";
import { visibleMesses } from "@/lib/messes";
import { MEAL_THEME, ratingTone } from "@/lib/theme";
import type { ReviewRow } from "@/lib/types";

export const metadata = { title: "Reviews · Mess Feedback" };

const PAGE_SIZE = 25;

// Filters live in the URL (?meal=lunch&tag=Too+salty), so a filtered view can
// be bookmarked or shared, and the filter form works even without JavaScript.
export default async function FeedbackPage({ searchParams }: PageProps<"/admin/feedback">) {
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const f = {
    date: get("date"),
    meal: get("meal"),
    rating: get("rating"),
    tag: get("tag"),
    cat: get("cat"),
    status: get("status"),
    urgent: get("urgent"),
  };
  const page = Math.max(1, Number(get("page")) || 1);

  // RLS limits staff to their messes; the column grants hide who wrote each review.
  const { supabase, profile } = await requireStaffOrAdmin();
  const { messes, selected, nameOf } = await visibleMesses(supabase, get("mess"));
  const isAdmin = profile.role === "admin";

  let q = supabase
    .from("reviews")
    .select(
      "id, mess_id, meal_date, meal, overall_rating, taste, quantity, hygiene, temperature, service, tags, message, message_flagged, is_urgent, status, admin_reply, replied_at, created_at",
      { count: "exact" },
    )
    .order("meal_date", { ascending: false })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (selected) q = q.eq("mess_id", selected);
  if (/^\d{4}-\d{2}-\d{2}$/.test(f.date)) q = q.eq("meal_date", f.date);
  if (isMeal(f.meal)) q = q.eq("meal", f.meal);
  if (f.rating === "low") q = q.lte("overall_rating", 2);
  else if (/^[1-5]$/.test(f.rating)) q = q.eq("overall_rating", Number(f.rating));
  if ((ISSUE_TAGS as readonly string[]).includes(f.tag)) q = q.contains("tags", [f.tag]);
  if (CATEGORIES.some((c) => c.key === f.cat)) q = q.lte(f.cat, 2);
  if (f.status === "open") q = q.neq("status", "resolved");
  else if (STATUSES.some((s) => s.key === f.status)) q = q.eq("status", f.status);
  if (f.urgent === "1") q = q.eq("is_urgent", true);

  const { data, count, error } = await q;
  const rows = (data ?? []) as unknown as ReviewRow[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const showMess = !selected && messes.length > 1;

  const pageHref = (p: number) => {
    const params = new URLSearchParams(Object.entries({ ...f, mess: selected }).filter(([, v]) => v));
    params.set("page", String(p));
    return `/admin/feedback?${params}`;
  };

  // Page number past the end (e.g. items were resolved while on the last
  // page): the API answers "range not satisfiable", so jump back to page 1.
  if (page > 1 && (error?.code === "PGRST103" || (!error && rows.length === 0))) redirect(pageHref(1));

  const select = "pill-select";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="eyebrow text-leaf">{selected ? nameOf(selected) : "All messes"}</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Reviews</h1>
        </div>
        <MessFilter messes={messes} value={selected} />
      </div>
      <form className="card flex flex-wrap items-center gap-2 p-3 sm:rounded-full">
        {selected && <input type="hidden" name="mess" value={selected} />}
        <input type="date" name="date" defaultValue={f.date} className={select} aria-label="Date" />
        <select name="meal" defaultValue={f.meal} className={select} aria-label="Meal">
          <option value="">All meals</option>
          {MEALS.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label}
            </option>
          ))}
        </select>
        <select name="rating" defaultValue={f.rating} className={select} aria-label="Rating">
          <option value="">Any rating</option>
          <option value="low">1–2★ (unhappy)</option>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n}★
            </option>
          ))}
        </select>
        <select name="tag" defaultValue={f.tag} className={select} aria-label="Issue tag">
          <option value="">Any issue</option>
          {ISSUE_TAGS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select name="cat" defaultValue={f.cat} className={select} aria-label="Low category">
          <option value="">Any category</option>
          {CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>
              Poor {c.label.toLowerCase()} (≤2)
            </option>
          ))}
        </select>
        <select name="status" defaultValue={f.status} className={select} aria-label="Status">
          <option value="">Any status</option>
          <option value="open">Not resolved</option>
          {STATUSES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1.5 rounded-full bg-coral-soft px-3 py-2 text-sm font-medium text-[#a8370b]">
          <input type="checkbox" name="urgent" value="1" defaultChecked={f.urgent === "1"} /> Urgent only
        </label>
        <button className="btn-primary h-9 px-4 text-sm">Apply</button>
        <Link href={selected ? `/admin/feedback?mess=${selected}` : "/admin/feedback"} className="px-2 py-1.5 text-sm text-muted underline">
          Clear
        </Link>
      </form>

      <p className="text-sm text-muted">
        {error ? "Couldn't load reviews." : `${total.toLocaleString("en-IN")} result${total === 1 ? "" : "s"}`}
        {!isAdmin && " · Reviewer identities are hidden."}
      </p>

      <ul className="space-y-3">
        {rows.map((r) => (
          <li
            key={r.id}
            className={`card p-5 ${r.is_urgent ? "border-coral/60 ring-4 ring-coral/10" : ""}`}
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className={`rounded-full px-2.5 py-1 font-display text-sm font-bold ${ratingTone(r.overall_rating).soft} ${ratingTone(r.overall_rating).text}`}>
                {r.overall_rating}★
              </span>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold text-ink-soft ${MEAL_THEME[r.meal].soft}`}>
                {MEAL_THEME[r.meal].emoji} {mealLabel(r.meal)}
              </span>
              <span className="text-ink-soft">
                {formatDate(r.meal_date)}
                {showMess && ` · ${nameOf(r.mess_id)}`}
              </span>
              {r.is_urgent && <span className="rounded-full bg-coral px-2.5 py-0.5 text-xs font-semibold text-white">Urgent</span>}
            </div>

            {r.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {r.tags.map((t) => (
                  <span key={t} className="rounded-full bg-paper px-2.5 py-1 text-xs font-medium text-ink-soft">
                    {t}
                  </span>
                ))}
              </div>
            )}

            {CATEGORIES.some((c) => r[c.key]) && (
              <p className="mt-2 text-xs text-muted">
                {CATEGORIES.filter((c) => r[c.key])
                  .map((c) => `${c.label} ${r[c.key]}`)
                  .join(" · ")}
              </p>
            )}

            {r.message && (
              <blockquote className="mt-3 rounded-2xl bg-paper px-4 py-3 text-ink before:mr-1 before:font-display before:text-xl before:text-muted before:content-['“']">
                {r.message}
                {r.message_flagged && <span className="ml-2 text-xs text-muted">(abusive words hidden)</span>}
              </blockquote>
            )}

            <StatusForm id={r.id} status={r.status} reply={r.admin_reply ?? ""} />
            {isAdmin && <RevealButton reviewId={r.id} />}
          </li>
        ))}
      </ul>

      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm">
          {page > 1 ? <Link href={pageHref(page - 1)} className="underline">← Newer</Link> : <span />}
          <span className="text-muted">
            Page {page} of {pages}
          </span>
          {page < pages ? <Link href={pageHref(page + 1)} className="underline">Older →</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
