import { createStaff, removeStaff, setUserActive, updateStaffMesses } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { requireAdmin } from "@/lib/auth";
import type { AppUser, Mess } from "@/lib/types";

export const metadata = { title: "People · Mess Feedback" };

const input = "rounded-lg border border-stone-300 px-3 py-1.5 text-sm";
const small = "rounded-md border border-stone-300 px-2 py-1 text-xs hover:bg-stone-100";

// Staff and admins only. Students have no account here: who wrote a review is
// stored encrypted on the review itself (see src/lib/identity.ts).
export default async function UsersPage() {
  const { supabase, profile } = await requireAdmin();

  const [{ data: staffRows }, { data: messRows }] = await Promise.all([
    supabase.from("users").select("id, email, role, full_name, mess_ids, is_active").order("role").order("email"),
    supabase.from("messes").select("id, name, location, is_active").order("name"),
  ]);
  const staff = (staffRows ?? []) as AppUser[];
  const messes = (messRows ?? []) as Mess[];

  const messCheckboxes = (selected: string[] = []) => (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {messes.map((m) => (
        <label key={m.id} className="flex items-center gap-1 text-sm">
          <input type="checkbox" name="mess_ids" value={m.id} defaultChecked={selected.includes(m.id)} /> {m.name}
        </label>
      ))}
    </div>
  );

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h1 className="text-lg font-semibold">Staff &amp; admins</h1>
        <ul className="space-y-2">
          {staff.map((u) => (
            <li key={u.id} className={`rounded-xl border bg-white p-4 ${u.is_active ? "border-stone-200" : "border-dashed border-stone-300 opacity-70"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{u.full_name || u.email}</span>
                {u.full_name && <span className="text-sm text-stone-500">{u.email}</span>}
                <span className={`rounded px-2 py-0.5 text-xs ${u.role === "admin" ? "bg-violet-100 text-violet-800" : "bg-sky-100 text-sky-800"}`}>
                  {u.role}
                </span>
                {!u.is_active && <span className="rounded bg-stone-200 px-2 py-0.5 text-xs">blocked</span>}
                {u.id === profile.id ? (
                  <span className="ml-auto text-xs text-stone-400">you</span>
                ) : (
                  <div className="ml-auto flex gap-2">
                    <form action={setUserActive}>
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="active" value={u.is_active ? "0" : "1"} />
                      <button className={small}>{u.is_active ? "Block" : "Unblock"}</button>
                    </form>
                    <form action={removeStaff}>
                      <input type="hidden" name="id" value={u.id} />
                      <ConfirmButton message={`Remove ${u.email}? Their login will be deleted.`} className={`${small} border-red-200 text-red-700 hover:bg-red-50`}>
                        Remove
                      </ConfirmButton>
                    </form>
                  </div>
                )}
              </div>
              {u.role === "staff" && (
                <ActionForm action={updateStaffMesses} submitLabel="Save messes" className="mt-3 flex flex-wrap items-center gap-3" buttonClassName={small}>
                  <input type="hidden" name="id" value={u.id} />
                  {messCheckboxes(u.mess_ids)}
                </ActionForm>
              )}
            </li>
          ))}
        </ul>

        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="font-medium">Add staff or admin</h2>
          <p className="text-sm text-stone-500">
            Any email works (Gmail is fine). Share the temporary password with them privately; they can change it
            under their name in the top bar.
          </p>
          <ActionForm action={createStaff} submitLabel="Add person" resetOnSuccess className="mt-3 space-y-3">
            <div className="flex flex-wrap gap-2">
              <input name="full_name" maxLength={100} placeholder="Name" className={input} />
              <input name="email" type="email" required placeholder="Email" className={input} />
              <input name="password" type="text" required minLength={10} placeholder="Temporary password (10+ chars)" autoComplete="off" className={input} />
              <select name="role" className={input} defaultValue="staff" aria-label="Role">
                <option value="staff">Staff: sees reviews of their messes, no student details</option>
                <option value="admin">Admin: full access</option>
              </select>
            </div>
            <div>
              <div className="mb-1 text-xs text-stone-500">Messes (for staff)</div>
              {messCheckboxes()}
            </div>
          </ActionForm>
        </div>
      </section>
    </div>
  );
}
