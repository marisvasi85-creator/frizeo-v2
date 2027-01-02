import ProEstimate from "./ProEstimate";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { consumablesEnabled, isWallet, WALLETS, stripeTestConfigured, topupPacks, WALLET_LABELS } from "@/lib/billing/consumables/config";
import { creditBalances, type WalletBalance } from "@/lib/billing/consumables/ledger";
import { supabaseAdmin } from "@/lib/supabase/admin";
import TopupButton from "./TopupButton";

export default async function ConsumablesPage({ searchParams }: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  if (!consumablesEnabled()) notFound();
  const session = await getAdminSession();
  if (!session?.tenantId) redirect("/login");
  if (session.role !== "owner") redirect("/admin/dashboard");

  const tenantId = session.tenantId;
  const [{ checkout }, balances, { data: orders, error: orderError }] = await Promise.all([
    searchParams,
    creditBalances(tenantId).catch(() => null),
    supabaseAdmin.from("frizeo3_credit_topups")
      .select("id,wallet,units,amount_minor,state,created_at")
      .eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(10),
  ]);
  const byWallet = new Map<string, WalletBalance>(balances?.map((row) => [row.wallet, row]));
  const enabled = stripeTestConfigured() && Boolean(balances) && !orderError;
  const formatPrice = (amount: number) => new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" }).format(amount / 100);
  const statusLabels: Record<string, string> = { pending: "În așteptare", paid: "Confirmat", review: "În verificare" };

  return (
    <div className="space-y-6">
      <Link href="/admin/billing" className="underline">Înapoi la abonament</Link>
      <h1 className="text-2xl font-semibold">Solduri și consumabile</h1>
      <p className="text-sm text-frz-ink/70">Pachete și cote de test, numai pe staging. Soldurile aparțin salonului.</p>
      <p className="text-sm text-frz-ink/70">Simularea scade un credit din soldul selectat. Nu trimite mesaje și nu apelează modele AI.</p>
      <ProEstimate />
      {checkout === "returned" && (
        <p role="status">Te-ai întors de la Stripe. Dacă soldul nu s-a actualizat, verifică plata folosind butonul de mai jos.</p>
      )}
      <TopupButton reconcile disabled={!enabled} />
      {!enabled && <p role="status">Checkoutul de test este momentan indisponibil.</p>}
      <div className="grid gap-4 lg:grid-cols-3">
        {WALLETS.filter(w=>w!=="whatsapp").map((wallet) => {
          const balance = byWallet.get(wallet);
          return (
            <section key={wallet} className="rounded-xl border border-frz-line bg-frz-card p-5 space-y-3">
              <h2 className="font-semibold">{WALLET_LABELS[wallet]}</h2>
              <p className="text-2xl font-semibold">{balance ? `${balance.available} credite` : "Indisponibil"}</p>
              {balance && <p className="text-sm text-frz-ink/70">Lunare {balance.monthly} · Cumpărate {balance.topup} · Promoționale {balance.promo}</p>}
              {topupPacks().filter(pack => pack.wallet === wallet).map(pack => (
                <div key={pack.sku} className="flex flex-wrap items-center justify-between gap-2">
                  <p>{pack.units} credite · {formatPrice(pack.amountMinor)}</p>
                  <TopupButton sku={pack.sku} disabled={!enabled} />
                </div>
              ))}
              <TopupButton wallet={wallet} disabled={!balance?.available} />
            </section>
          );
        })}
      </div>
      <section className="space-y-2">
        <h2 className="font-semibold">Ultimele achiziții</h2>
        {orderError ? <p>Istoricul este indisponibil.</p> : (orders ?? []).length === 0 ? <p>Nu ai achiziții.</p> : (
          <ul className="space-y-2">
            {(orders ?? []).map((order) => (
              <li key={order.id}>
                {isWallet(order.wallet) ? WALLET_LABELS[order.wallet] : order.wallet} · {order.units} credite · {formatPrice(order.amount_minor)} · {statusLabels[order.state]}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
