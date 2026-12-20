import { notFound, redirect } from "next/navigation";
import AdminPageHeader from "@/app/admin/components/AdminPageHeader";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { getTodayInBookingTimezone, parseBookingDateTime } from "@/lib/bookings/bookingTimezone";
import { isIsolatedStaging } from "@/lib/billing/phase1";
import { connectConfigured, connectEntitled, connectEnabled } from "@/lib/payments/testMode";
import { formatPaymentAmount } from "@/lib/payments/display";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { beginOnboarding, refreshAccount, savePaymentPolicy, managePayment } from "./actions";

const card = "space-y-3 rounded-2xl border border-frz-line bg-frz-card p-5";
const field = "rounded-lg border border-frz-line bg-frz-bg p-2 text-sm";
const button = "rounded-lg border border-frz-line px-3 py-2 text-sm font-medium";
const statuses: Record<string, string> = {
  pending: "În așteptare", expired: "Expirată", paid: "Încasată", refund_required: "De rambursat",
  refund_pending: "Rambursare în curs", refund_failed: "Rambursare eșuată", refunded: "Rambursată",
};

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ message?: string; month?: string; connect?: string }> }) {
  if (!isIsolatedStaging()) notFound();
  const session = await getAdminSession();
  if (!session?.tenantId || session.role !== "owner") redirect("/admin/dashboard");
  const tenantId = session.tenantId;
  const { message, month, connect } = await searchParams;
  const period = typeof month === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(month) ? month : getTodayInBookingTimezone().slice(0,7);
  const [year, selectedMonth] = period.split("-").map(Number);
  const next = new Date(Date.UTC(year, selectedMonth, 1)).toISOString().slice(0,10);
  const p_from = parseBookingDateTime(`${period}-01`, "00:00").toISOString();
  const p_to = parseBookingDateTime(next, "00:00").toISOString();
  const [right, account, services, policies, payments, totals] = await Promise.all([
    connectEntitled(tenantId),
    supabaseAdmin.from("frizeo5_connect_accounts").select("details_submitted,charges_enabled,payouts_enabled,disconnected_at")
      .eq("tenant_id", tenantId).maybeSingle(),
    supabaseAdmin.from("barber_services").select("id,name,display_name,price,barbers(display_name)")
      .eq("tenant_id", tenantId).eq("active", true).is("deleted_at", null).order("name").limit(100),
    supabaseAdmin.from("frizeo5_service_policies").select("service_id,mode,value").eq("tenant_id", tenantId),
    supabaseAdmin.from("frizeo5_booking_payments").select("id,service_name,amount_minor,refunded_minor,status,disputed,accepted_at,bookings(status,date,end_time)")
      .eq("tenant_id", tenantId).gte("accepted_at", p_from).lt("accepted_at", p_to).order("accepted_at", { ascending: false }).limit(80),
    supabaseAdmin.rpc("frizeo5_payment_totals", { p_tenant: tenantId, p_from, p_to }).maybeSingle(),
  ]);
  const report = totals.data as { paid: number; refunded: number; review_count: number } | null;
  const configured = connectConfigured() && right;
  const connected = account.data?.charges_enabled && account.data?.payouts_enabled && account.data?.details_submitted &&
    !account.data.disconnected_at;
  const policyById = new Map((policies.data ?? []).map((item) => [item.service_id, item]));
  const date = new Intl.DateTimeFormat("ro-RO", { timeZone: "Europe/Bucharest", dateStyle: "short", timeStyle: "short" });
  return <div className="space-y-5">
    <AdminPageHeader title="Plăți și avansuri" subtitle="Încasările de test ale salonului trec prin contul său Stripe Connect." />
    {message && <p role="status">{message}</p>}
    <section className={card}>
      <h2 className="font-semibold">Stripe Connect · Test Mode</h2>
      <p className="text-sm text-frz-muted">
        {account.data?.disconnected_at ? "Cont deconectat." : connected ? "Cont pregătit pentru plăți de test."
          : account.data ? "Onboarding incomplet sau cont restricționat." : "Salonul nu are un cont conectat."}
      </p>
      {connect === "return" && <p className="text-sm">Verifică starea contului după revenirea din Stripe.</p>}
      {configured && !connected && !account.data?.disconnected_at && <form action={beginOnboarding}>
        <button className={button}>{account.data ? "Continuă în Stripe" : "Conectează un cont Stripe"}</button>
      </form>}
      {!configured && <p className="text-sm text-frz-muted">{connectEnabled() && !right
        ? "Pilotul este disponibil pentru saloanele cu acces premium."
        : "Inițierea plăților de test este dezactivată."}</p>}
      {account.data && !account.data.disconnected_at && <form action={refreshAccount}><button className={button}>Verifică starea în Stripe</button></form>}
    </section>
    <section className={card}>
      <h2 className="font-semibold">Reguli de plată per serviciu</h2>
      {(services.error || policies.error) && <p>Datele serviciilor sunt temporar indisponibile.</p>}
      {(configured || policies.data?.length) ? services.data?.map((row) => {
        const policy = policyById.get(row.id);
        const barber = row.barbers as unknown as { display_name: string } | null;
        return <form key={row.id} action={savePaymentPolicy} className="flex flex-wrap items-end gap-3 border-t border-frz-line pt-3">
          <input type="hidden" name="service" value={row.id} />
          <p className="w-full font-medium">{row.display_name || row.name} · {barber?.display_name || "Salon"} · {formatPaymentAmount(Number(row.price) * 100)}</p>
          <label className="grid gap-1 text-sm">Regulă<select className={field} name="mode" defaultValue={policy?.mode || "none"}>
            <option value="none">Fără plată online</option>
            <option value="fixed">Avans fix</option>
            <option value="percentage">Avans procentual</option>
            <option value="full">Plată integrală</option>
          </select></label>
          <label className="grid gap-1 text-sm">Lei sau procent<input className={field} name="value" inputMode="decimal"
            defaultValue={policy?.value == null ? "" : policy.value / 100} /></label>
          <button className={button}>Salvează regula</button>
        </form>;
      }) : null}
    </section>
    <section className={card}>
      <h2 className="font-semibold">Istoric plăți de test</h2>
      <form className="flex flex-wrap items-center gap-2"><label className="text-sm">Luna <input className={field} type="month" name="month" defaultValue={period} /></label>
        <button className={button}>Aplică</button></form>
      {report && <p className="text-sm">Încasat {formatPaymentAmount(report.paid)} · Rambursat {formatPaymentAmount(report.refunded)} · De verificat {report.review_count}</p>}
      {payments.error && <p>Istoricul plăților nu a putut fi încărcat.</p>}
      {!payments.error && !payments.data?.length && <p className="text-sm text-frz-muted">Nu sunt plăți de test în luna selectată.</p>}
      {payments.data?.map((row) => {
        const booking = row.bookings as unknown as { status: string; date: string; end_time: string } | null;
        const afterVisit = booking && parseBookingDateTime(booking.date, booking.end_time).getTime() <= Date.now();
        return <article key={row.id} className="space-y-2 border-t border-frz-line pt-3">
          <p className="font-medium">{row.service_name} · {formatPaymentAmount(row.amount_minor)}</p>
          <p className="text-sm text-frz-muted">{date.format(new Date(row.accepted_at))} · {row.disputed ? "Dispută" : statuses[row.status]}
            {row.refunded_minor > 0 && ` · Rambursat ${formatPaymentAmount(row.refunded_minor)}`}</p>
          {!row.disputed && <form action={managePayment} className="flex flex-wrap gap-2">
            <input name="payment" type="hidden" value={row.id} />
            <button className={button} name="action" value="reconcile">Verifică în Stripe</button>
            {row.status === "refund_failed" && <button className={button} name="action" value="retry_refund">Reia rambursarea</button>}
            {row.status === "paid" && booking?.status === "no_show" && <button className={button} name="action" value="refund">Rambursează suma</button>}
            {row.status === "paid" && booking?.status === "confirmed" && afterVisit &&
              <button className={button} name="action" value="no_show">Marchează neprezentarea</button>}
          </form>}
        </article>;
      })}
    </section>
  </div>;
}
