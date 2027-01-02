import { notFound, redirect } from "next/navigation";
import AdminPageHeader from "@/app/admin/components/AdminPageHeader";
import PremiumLocked from "@/app/admin/components/PremiumLocked";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { getPremiumAccess, phase4Enabled, premiumDenialMessage } from "@/lib/billing/premium";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createCampaign, registerContact, revokeContact, runEmailQueue, scheduleCampaign, stopCampaign } from "./actions";

const card = "space-y-3 rounded-2xl border border-frz-line bg-frz-card p-5";
const input = "mt-1 block w-full rounded-lg border border-frz-line bg-frz-bg p-2";
const button = "inline-flex min-h-11 items-center rounded-xl bg-frz-ink px-4 text-sm text-frz-ink-contrast";
const states: Record<string, string> = { draft: "Draft", scheduled: "Programată", queued: "În coadă", cancelled: "Oprită",
  pending: "În așteptare", processing: "În procesare", sent: "Acceptat în sandbox", simulated: "Simulat",
  skipped: "Exclus", failed: "Eșuat", uncertain: "De verificat" };

export default async function SalonEmailPage({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  if (!phase4Enabled()) notFound();
  const session = await getAdminSession();
  if (!session?.tenantId || !["owner", "manager"].includes(session.role ?? "")) redirect("/admin/dashboard");
  const tenantId = session.tenantId;
  const [access, automations, params] = await Promise.all([
    getPremiumAccess(tenantId, "frizeo_email"), getPremiumAccess(tenantId, "automations"), searchParams,
  ]);
  if (!access.allowed) return <PremiumLocked message={premiumDenialMessage("frizeo_email", "premium_required")} />;
  const [contacts, campaigns, results] = await Promise.all([
    supabaseAdmin.from("frizeo3_email_contacts").select("id,address,segment,unsubscribed_at")
      .eq("tenant_id", tenantId).order("consent_at", { ascending: false }).limit(100),
    supabaseAdmin.from("frizeo3_email_campaigns").select("id,subject,segment,cadence,state,next_run_at")
      .eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(30),
    supabaseAdmin.from("frizeo3_email_deliveries").select("id,state,scheduled_for,frizeo3_email_campaigns(subject)")
      .eq("tenant_id", tenantId).order("scheduled_for", { ascending: false }).limit(50),
  ]);
  const date = new Intl.DateTimeFormat("ro-RO", { timeZone: "Europe/Bucharest", dateStyle: "short", timeStyle: "short" });
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Frizeo Email" subtitle="Contacte cu consimțământ, campanii și automatizări ale salonului." />
      {params.message && <p role="status">{params.message}</p>}
      <p className="text-sm text-frz-muted">{process.env.FRIZEO_3_PREMIUM_EMAIL_SANDBOX === "resend"
        ? "Testarea folosește adresa sandbox a furnizorului." : "Trimiterile sunt simulate. Nu pleacă emailuri reale către clienți."}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <form action={registerContact} className={card}>
          <h2 className="text-lg font-semibold">Adaugă contact</h2>
          <label className="block text-sm">Email<input className={input} name="email" type="email" maxLength={254} required /></label>
          <label className="block text-sm">Segment opțional<input className={input} name="segment" maxLength={60} /></label>
          <label className="block text-sm">Sursa și data consimțământului<input className={input} name="evidence" minLength={5} maxLength={250} required /></label>
          <label className="block text-sm"><input name="consent" type="checkbox" required /> Contactul și-a dat acordul pentru mesaje de marketing de la salon.</label>
          <button className={button}>Salvează contactul</button>
        </form>
        <form action={createCampaign} className={card}>
          <h2 className="text-lg font-semibold">Campanie nouă</h2>
          <label className="block text-sm">Subiect<input className={input} name="subject" required maxLength={120} /></label>
          <label className="block text-sm">Mesaj<textarea className={input} name="body" required maxLength={6000} rows={4} /></label>
          <label className="block text-sm">Segment opțional<input className={input} name="segment" maxLength={60} placeholder="Gol pentru toate contactele cu acord" /></label>
          {automations.allowed && <label className="block text-sm"><input name="weekly" type="checkbox" /> Repetă săptămânal</label>}
          <button className={button}>Salvează draftul</button>
        </form>
      </div>
      <section className={card}>
        <h2 className="text-lg font-semibold">Campanii și automatizări</h2>
        {campaigns.error && <p>Campaniile nu au putut fi încărcate.</p>}
        {!campaigns.data?.length && <p className="text-sm text-frz-muted">Nu ai campanii salvate.</p>}
        {campaigns.data?.map((row) => (
          <article key={row.id} className="space-y-2 border-t border-frz-line py-3">
            <p className="font-medium break-words">{row.subject}</p>
            <p className="text-sm text-frz-muted">{states[row.state]} · {row.cadence === "weekly" ? "Săptămânal" : "O singură dată"}
              {row.segment && ` · ${row.segment}`}{row.next_run_at && ` · ${date.format(new Date(row.next_run_at))}`}</p>
            {row.state === "draft" ? (
              <form action={scheduleCampaign} className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="id" value={row.id} />
                <label className="text-sm">Data și ora în București<input type="datetime-local" name="schedule" className={input} /></label>
                <button className={button}>Programează campania</button>
              </form>
            ) : row.state !== "cancelled" && <form action={stopCampaign}>
              <input type="hidden" name="id" value={row.id} /><button className="underline">Oprește campania</button>
            </form>}
          </article>
        ))}
        <form action={runEmailQueue}><button className={button}>Procesează coada</button></form>
      </section>
      <section className={card}>
        <h2 className="text-lg font-semibold">Contacte recente</h2>
        {contacts.error && <p>Contactele nu au putut fi încărcate.</p>}
        <ul className="divide-y divide-frz-line">
          {contacts.data?.map((row) => <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
            <span className="break-all">{row.address}{row.segment && ` · ${row.segment}`}</span>
            {row.unsubscribed_at ? <span>Dezabonat</span> : <form action={revokeContact}>
              <input type="hidden" name="id" value={row.id} /><button className="underline">Dezabonează</button>
            </form>}
          </li>)}
        </ul>
      </section>
      <section className={card}>
        <h2 className="text-lg font-semibold">Istoricul livrărilor</h2>
        {results.error && <p>Istoricul nu a putut fi încărcat.</p>}
        {!results.data?.length && <p className="text-sm text-frz-muted">Nu ai livrări procesate.</p>}
        <ul className="divide-y divide-frz-line">
          {results.data?.map((row) => <li key={row.id} className="py-2 text-sm">
            {(row.frizeo3_email_campaigns as unknown as { subject: string } | null)?.subject} · {states[row.state]} · {date.format(new Date(row.scheduled_for))}
          </li>)}
        </ul>
      </section>
    </div>
  );
}
