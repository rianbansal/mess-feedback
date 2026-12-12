import { changePassword } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import { requireStaffOrAdmin } from "@/lib/auth";

export const metadata = { title: "My account · Mess Feedback" };

const input = "field text-sm";

export default async function AccountPage() {
  const { profile } = await requireStaffOrAdmin();
  return (
    <div className="max-w-sm space-y-4">
      <h1 className="font-display text-3xl font-bold tracking-tight">My account</h1>
      <p className="text-sm text-ink-soft">
        {profile.full_name && <>{profile.full_name} · </>}
        {profile.email} · <span className="capitalize">{profile.role}</span>
      </p>
      <section className="card p-5">
        <h2 className="font-display text-lg font-semibold">Change password</h2>
        <ActionForm action={changePassword} submitLabel="Change password" resetOnSuccess className="mt-3 space-y-2">
          <input name="password" type="password" required minLength={10} autoComplete="new-password" placeholder="New password (10+ characters)" className={input} />
          <input name="confirm" type="password" required minLength={10} autoComplete="new-password" placeholder="Repeat new password" className={input} />
        </ActionForm>
      </section>
    </div>
  );
}
