import { changePassword } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import { requireStaffOrAdmin } from "@/lib/auth";

export const metadata = { title: "My account · Mess Feedback" };

const input = "w-full rounded-lg border border-stone-300 px-3 py-2 text-sm";

export default async function AccountPage() {
  const { profile } = await requireStaffOrAdmin();
  return (
    <div className="max-w-sm space-y-4">
      <h1 className="text-lg font-semibold">My account</h1>
      <p className="text-sm text-stone-600">
        {profile.full_name && <>{profile.full_name} · </>}
        {profile.email} · <span className="capitalize">{profile.role}</span>
      </p>
      <section className="rounded-xl border border-stone-200 bg-white p-4">
        <h2 className="font-medium">Change password</h2>
        <ActionForm action={changePassword} submitLabel="Change password" resetOnSuccess className="mt-3 space-y-2">
          <input name="password" type="password" required minLength={10} autoComplete="new-password" placeholder="New password (10+ characters)" className={input} />
          <input name="confirm" type="password" required minLength={10} autoComplete="new-password" placeholder="Repeat new password" className={input} />
        </ActionForm>
      </section>
    </div>
  );
}
