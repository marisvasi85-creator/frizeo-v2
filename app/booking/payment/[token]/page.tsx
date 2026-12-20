import { notFound, redirect } from "next/navigation";
import { isIsolatedStaging } from "@/lib/billing/phase1";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { checkoutLocation, paymentByToken, paymentPath, reconcileCheckout } from "@/lib/payments/bookingPayments";
import { formatPaymentAmount } from "@/lib/payments/display";
import PaymentRefresh from "./PaymentRefresh";

export const metadata = { title: "Plată programare · Frizeo", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function PaymentPage({
  params, searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ failed?: string }>;
}) {
  if (!isIsolatedStaging()) notFound();
  const [{ token }, { failed }] = await Promise.all([params, searchParams]);
  const payment = await paymentByToken(token);
  if (!payment) notFound();
  const statusPath = paymentPath(token);
  if (payment.status === "paid" && payment.booking_id) {
    const { data: booking } = await supabaseAdmin.from("bookings").select("id,status,cancel_token")
      .eq("tenant_id", payment.tenant_id).eq("id", payment.booking_id).maybeSingle();
    if (booking?.status === "confirmed" || booking?.status === "completed") {
      redirect(`/booking/confirmed/${booking.id}?t=${encodeURIComponent(booking.cancel_token)}`);
    }
  }
  const expired = Date.parse(payment.hold_expires_at) <= Date.now();
  async function checkPayment() {
    "use server";
    if (!isIsolatedStaging()) notFound();
    const current = await paymentByToken(token);
    if (!current) notFound();
    let failed = false;
    try { await reconcileCheckout(current); } catch { failed = true; }
    redirect(failed ? `${statusPath}?failed=1` : statusPath);
  }
  async function resumePayment() {
    "use server";
    if (!isIsolatedStaging()) notFound();
    const current = await paymentByToken(token);
    if (!current) notFound();
    let destination: string;
    try { destination = (await checkoutLocation(current)).checkoutUrl; }
    catch { destination = `${statusPath}?failed=1`; }
    redirect(destination);
  }
  const messages = {
    pending: expired ? "Rezervarea temporară a expirat. Dacă plata a fost încasată târziu, va fi rambursată."
      : payment.failure_code ? "Ultima încercare de plată a eșuat. Poți încerca din nou în intervalul rămas."
      : "Așteptăm confirmarea plății de la Stripe.",
    expired: "Rezervarea temporară a expirat.",
    paid: "Plata a fost verificată.",
    refund_required: "Programarea nu mai este disponibilă. Rambursarea este în curs de inițiere.",
    refund_pending: "Stripe procesează rambursarea.",
    refund_failed: "Rambursarea necesită verificarea salonului.",
    refunded: "Stripe a confirmat rambursarea.",
  };
  return <main className="mx-auto max-w-lg space-y-4 p-6">
    <h1 className="text-2xl font-semibold">Starea plății de test</h1>
    <p>{payment.service_name} · {formatPaymentAmount(payment.amount_minor)}</p>
    <p role="status">{payment.disputed ? "Plata este în dispută." : messages[payment.status]}</p>
    {failed && <p role="status">Stripe nu a putut fi verificat momentan. Încearcă din nou.</p>}
    {payment.status === "pending" && !expired && <>
      <PaymentRefresh />
      <form action={resumePayment}><button className="rounded-xl bg-frz-ink px-4 py-2 text-frz-ink-contrast">Reia plata de test</button></form>
    </>}
    {payment.status !== "refunded" && <form action={checkPayment}>
      <button className="rounded-xl border border-frz-line px-4 py-2">Verifică plata</button>
    </form>}
  </main>;
}
