import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { addQrCode, setQrActive, updateMess } from "@/app/admin/actions";
import ActionForm from "@/components/admin/ActionForm";
import ConfirmButton from "@/components/admin/ConfirmButton";
import PrintButton from "@/components/admin/PrintButton";
import { requireAdmin } from "@/lib/auth";
import { siteUrl } from "@/lib/site";
import { isUuid } from "@/lib/validation";

export const metadata = { title: "Mess · Mess Feedback" };

const input = "rounded-lg border border-stone-300 px-3 py-1.5 text-sm";

export default async function MessPage({ params }: PageProps<"/admin/messes/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase } = await requireAdmin();

  const [{ data: mess }, { data: codes }] = await Promise.all([
    supabase.from("messes").select("id, name, location, is_active").eq("id", id).maybeSingle(),
    supabase.from("qr_codes").select("id, code, label, is_active, created_at").eq("mess_id", id).order("created_at"),
  ]);
  if (!mess) notFound();

  const base = await siteUrl();
  const qrs = await Promise.all(
    (codes ?? []).map(async (c) => {
      const url = `${base}/q/${c.code}`;
      const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
      return { ...c, url, svg };
    }),
  );
  const active = qrs.filter((q) => q.is_active);

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <Link href="/admin/messes" className="text-sm text-stone-500 underline">
          ← All messes
        </Link>
        <h1 className="mt-1 text-lg font-semibold">{mess.name}</h1>
      </div>

      <section className="rounded-xl border border-stone-200 bg-white p-4 print:hidden">
        <h2 className="font-medium">Details</h2>
        <ActionForm action={updateMess} submitLabel="Save" className="mt-3 flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={mess.id} />
          <input name="name" required defaultValue={mess.name} className={input} aria-label="Name" />
          <input name="location" defaultValue={mess.location ?? ""} placeholder="Location" className={input} aria-label="Location" />
          <label className="flex items-center gap-1 text-sm">
            <input type="checkbox" name="is_active" defaultChecked={mess.is_active} /> Active (accepting reviews)
          </label>
        </ActionForm>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <h2 className="font-medium">
            QR codes <span className="text-sm font-normal text-stone-500">({active.length} active)</span>
          </h2>
          {active.length > 0 && <PrintButton label="Print active codes" />}
        </div>
        <p className="text-sm text-stone-500 print:hidden">
          All active codes work at the same time. Stick a couple of backups on different tables. If one gets torn
          or the link leaks, switch just that one off.
        </p>

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {qrs.map((q) => (
            <li
              key={q.id}
              className={`rounded-xl border bg-white p-4 text-center break-inside-avoid ${
                q.is_active ? "border-stone-200" : "border-dashed border-stone-300 opacity-60 print:hidden"
              }`}
            >
              <div className="mx-auto w-44" dangerouslySetInnerHTML={{ __html: q.svg }} />
              <div className="mt-2 font-semibold">Rate today&apos;s meal</div>
              <div className="text-sm text-stone-600">
                {mess.name}
                {q.label ? ` · ${q.label}` : ""}
              </div>
              <div className="mt-1 break-all text-[11px] text-stone-400">{q.url}</div>
              <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs print:hidden">
                <a
                  href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(q.svg)}`}
                  download={`qr-${q.code}.svg`}
                  className="rounded-md border border-stone-300 px-2 py-1 hover:bg-stone-100"
                >
                  Download
                </a>
                <form action={setQrActive}>
                  <input type="hidden" name="id" value={q.id} />
                  <input type="hidden" name="mess_id" value={mess.id} />
                  <input type="hidden" name="active" value={q.is_active ? "0" : "1"} />
                  {q.is_active ? (
                    <ConfirmButton
                      message="Switch off this QR code? Anyone scanning it will see 'not active'."
                      className="rounded-md border border-red-200 px-2 py-1 text-red-700 hover:bg-red-50"
                    >
                      Switch off
                    </ConfirmButton>
                  ) : (
                    <button className="rounded-md border border-stone-300 px-2 py-1 hover:bg-stone-100">Switch on</button>
                  )}
                </form>
              </div>
            </li>
          ))}
        </ul>

        <div className="rounded-xl border border-stone-200 bg-white p-4 print:hidden">
          <h3 className="text-sm font-medium">Add a QR code</h3>
          <ActionForm action={addQrCode} submitLabel="Add QR code" resetOnSuccess className="mt-2 flex flex-wrap items-center gap-2">
            <input type="hidden" name="mess_id" value={mess.id} />
            <input name="label" maxLength={60} placeholder="Label, e.g. Table row C (optional)" className={input} />
          </ActionForm>
        </div>
      </section>
    </div>
  );
}
