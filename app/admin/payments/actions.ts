"use server";

import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { isIsolatedStaging } from "@/lib/billing/phase1";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { connectConfigured, connectEntitled } from "@/lib/payments/testMode";
import { connectOnboarding, refreshConnectAccount } from "@/lib/payments/accounts";
import { isPaymentUuid, reconcileCheckout, reconcileRefund, type BookingPayment } from "@/lib/payments/bookingPayments";

async function owner() {
  const session = await getAdminSession();
  if (!isIsolatedStaging() || !session?.tenantId || session.role !== "owner") redirect("/admin/dashboard");
  return { tenantId: session.tenantId, actor: session.user.id };
}

function finish(message: string): never {
  redirect(`/admin/payments?message=${encodeURIComponent(message)}`);
}

export async function beginOnboarding() {
  const { tenantId, actor } = await owner();
  let url: string;
  try { url = await connectOnboarding(tenantId, actor); }
  catch { finish("Onboardingul Stripe Test Mode nu este disponibil momentan."); }
  redirect(url);
}

export async function refreshAccount() {
  const { tenantId } = await owner();
  try { await refreshConnectAccount(tenantId); }
  catch { finish("Nu am putut actualiza contul conectat."); }
  finish("Starea contului a fost actualizată din Stripe.");
}

export async function savePaymentPolicy(form: FormData) {
  const { tenantId, actor } = await owner();
  const service = form.get("service");
  const mode = form.get("mode");
  if (!isPaymentUuid(service) || typeof mode !== "string" || !["none","fixed","percentage","full"].includes(mode)) {
    finish("Alege un serviciu și o regulă de plată.");
  }
  if (mode !== "none" && (!connectConfigured() || !(await connectEntitled(tenantId)))) {
    finish("Regula de plată necesită acces Connect în Test Mode.");
  }
  const raw = String(form.get("value") || "").trim();
  let value: number | null = null;
  if (mode === "fixed" || mode === "percentage") {
    if (!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(raw)) finish("Introdu o valoare cu maximum două zecimale.");
    value = Math.round(Number(raw.replace(",", ".")) * 100);
    if (value <= 0 || (mode === "percentage" && value > 10000)) finish("Introdu un procent pozitiv de cel mult 100%.");
  }
  const { error } = await supabaseAdmin.rpc("frizeo5_set_policy", {
    p_tenant: tenantId, p_actor: actor, p_service: service, p_mode: mode, p_value: value,
  });
  finish(error ? "Regula nu a fost salvată. Plata trebuie să fie între 2 lei și prețul serviciului." : "Regula de plată a fost salvată.");
}

export async function managePayment(form: FormData) {
  const { tenantId, actor } = await owner();
  const id = form.get("payment");
  const action = form.get("action");
  if (!isPaymentUuid(id) || typeof action !== "string" ||
      !["reconcile","retry_refund","refund","no_show"].includes(action)) finish("Operațiune invalidă.");
  if (action === "refund" || action === "no_show") {
    const { error } = await supabaseAdmin.rpc("frizeo5_owner_payment_action", {
      p_payment: id, p_tenant: tenantId, p_actor: actor, p_action: action,
    });
    if (error) finish("Programarea nu este eligibilă pentru această operațiune.");
    if (action === "no_show") finish("Neprezentarea a fost înregistrată.");
  }
  const { data } = await supabaseAdmin.from("frizeo5_booking_payments").select("*").eq("tenant_id", tenantId).eq("id", id).maybeSingle();
  if (!data) finish("Plata nu a fost găsită.");
  const payment = data as BookingPayment;
  if (action === "retry_refund" && payment.status !== "refund_failed") finish("Rambursarea nu poate fi relansată în starea curentă.");
  try {
    if (payment.status === "pending" || payment.status === "expired") await reconcileCheckout(payment);
    else await reconcileRefund(payment, action === "retry_refund");
  } catch {
    finish("Stripe nu a putut procesa operațiunea. Starea rămâne disponibilă pentru verificare.");
  }
  finish("Plata a fost verificată în Stripe Test Mode.");
}
