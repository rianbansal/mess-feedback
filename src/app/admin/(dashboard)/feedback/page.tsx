import Link from "next/link";
import { redirect } from "next/navigation";
import MessFilter from "@/components/admin/MessFilter";
import RevealButton from "@/components/admin/RevealButton";
import StatusForm from "@/components/admin/StatusForm";
import { requireStaffOrAdmin } from "@/lib/auth";
import { CATEGORIES, ISSUE_TAGS, STATUSES } from "@/lib/constants";
import { MEALS, formatDate, isMeal, mealLabel } from "@/lib/meals";
import { visibleMesses } from "@/lib/messes";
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

  const select = "rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-semibold">Reviews{selected ? ` · ${nameOf(selected)}` : ""}</h1>
        <MessFilter messes={messes} value={selected} />
      </div>
      <form className="flex flex-wrap items-end gap-2 rounded-xl border border-stone-200 bg-white p-3">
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
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" name="urgent" value="1" defaultChecked={f.urgent === "1"} /> Urgent only
        </label>
        <button className="rounded-lg bg-stone-900 px-4 py-1.5 text-sm font-medium text-white">Apply</button>
        <Link href={selected ? `/admin/feedback?mess=${selected}` : "/admin/feedback"} className="px-2 py-1.5 text-sm text-stone-500 underline">
          Clear
        </Link>
      </form>

      <p className="text-sm text-stone-500">
        {error ? "Couldn't load reviews." : `${total.toLocaleString("en-IN")} result${total === 1 ? "" : "s"}`}
        {!isAdmin && " · Reviewer identities are hidden."}
      </p>

      <ul className="space-y-3">
        {rows.map((r) => (
          <li
            key={r.id}
            className={`rounded-xl border bg-white p-4 ${r.is_urgent ? "border-red-300" : "border-stone-200"}`}
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="text-amber-500" aria-label={`${r.overall_rating} stars`}>
                {"★".repeat(r.overall_rating)}
                <span className="text-stone-300">{"★".repeat(5 - r.overall_rating)}</span>
              </span>
              <span className="text-stone-600">
                {mealLabel(r.meal)} · {formatDate(r.meal_date)}
                {showMess && ` · ${nameOf(r.mess_id)}`}
              </span>
              {r.is_urgent && <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">Urgent</span>}
            </div>

            {r.tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {r.tags.map((t) => (
                  <span key={t} className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-700">
                    {t}
                  </span>
                ))}
              </div>
            )}

            {CATEGORIES.some((c) => r[c.key]) && (
              <p className="mt-2 text-xs text-stone-500">
                {CATEGORIES.filter((c) => r[c.key])
                  .map((c) => `${c.label} ${r[c.key]}`)
                  .join(" · ")}
              </p>
            )}

            {r.message && (
              <blockquote className="mt-2 border-l-2 border-stone-300 pl-3 text-stone-800">
                {r.message}
                {r.message_flagged && <span className="ml-2 text-xs text-stone-400">(abusive words hidden)</span>}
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
          <span className="text-stone-500">
            Page {page} of {pages}
          </span>
          {page < pages ? <Link href={pageHref(page + 1)} className="underline">Older →</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
