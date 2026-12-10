import Link from "next/link";
import { createMess } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "Messes · Mess Feedback" };

const input = "rounded-lg border border-stone-300 px-3 py-1.5 text-sm";

export default async function MessesPage() {
  const { supabase } = await requireAdmin();
  const [{ data: messes }, { data: codes }] = await Promise.all([
    supabase.from("messes").select("id, name, location, is_active").order("name"),
    supabase.from("qr_codes").select("mess_id, is_active"),
  ]);
  const activeCodes = (id: string) => (codes ?? []).filter((c) => c.mess_id === id && c.is_active).length;

  return (
    <div className="space-y-6">
      <h1 className="text-lg font-semibold">Messes &amp; QR codes</h1>

      <ul className="grid gap-3 sm:grid-cols-2">
        {(messes ?? []).map((m) => (
          <li key={m.id}>
            <Link
              href={`/admin/messes/${m.id}`}
              className="block rounded-xl border border-stone-200 bg-white p-4 hover:border-stone-400"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium">{m.name}</span>
                {!m.is_active && <span className="rounded bg-stone-200 px-2 py-0.5 text-xs">Inactive</span>}
              </div>
              {m.location && <div className="text-sm text-stone-500">{m.location}</div>}
              <div className="mt-2 text-sm text-stone-600">
                {activeCodes(m.id)} active QR code{activeCodes(m.id) === 1 ? "" : "s"} · Manage →
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <section className="rounded-xl border border-stone-200 bg-white p-4">
        <h2 className="font-medium">Add a mess</h2>
        <p className="text-sm text-stone-500">It starts with one QR code; add backups on its page.</p>
        <ActionForm action={createMess} submitLabel="Add mess" resetOnSuccess className="mt-3 flex flex-wrap items-center gap-2">
          <input name="name" required minLength={2} maxLength={80} placeholder="Name, e.g. Mega Mess" className={input} />
          <input name="location" maxLength={120} placeholder="Location (optional)" className={input} />
        </ActionForm>
      </section>
    </div>
  );
}
