import { notFound, redirect } from "next/navigation";
import { isIsolatedStaging } from "@/lib/billing/phase1";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { salonUnsubscribeDigest } from "@/lib/frizeo-email/salonDelivery";

export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function SalonUnsubscribePage({ params, searchParams }: {
  params: Promise<{ token: string }>; searchParams: Promise<{ done?: string }>;
}) {
  if (!isIsolatedStaging()) notFound();
  const { token } = await params;
  if (!/^[\w-]{43}$/.test(token)) notFound();
  const { done } = await searchParams;
  async function unsubscribe() {
    "use server";
    if (!isIsolatedStaging()) notFound();
    const { data } = await supabaseAdmin.from("frizeo3_email_unsubscribe_tokens")
      .select("tenant_id,contact_id").eq("digest", salonUnsubscribeDigest(token)).maybeSingle();
    if (!data) notFound();
    const { error } = await supabaseAdmin.from("frizeo3_email_contacts")
      .update({ unsubscribed_at: new Date().toISOString() }).eq("tenant_id", data.tenant_id)
      .eq("id", data.contact_id).is("unsubscribed_at", null);
    if (error) throw new Error("Dezabonarea nu a putut fi salvată.");
    redirect(`/email/unsubscribe/salon/${token}?done=1`);
  }
  return <main className="mx-auto max-w-lg space-y-4 p-6">
    <h1 className="text-2xl font-semibold">Dezabonare de la mesajele salonului</h1>
    {done === "1" ? <p>Dezabonarea a fost salvată.</p> : <form action={unsubscribe}>
      <button className="rounded-lg bg-frz-ink px-4 py-2 text-frz-ink-contrast">Confirmă dezabonarea</button>
    </form>}
  </main>;
}
