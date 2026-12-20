import { notFound, redirect } from "next/navigation";
import AdminPageHeader from "@/app/admin/components/AdminPageHeader";
import { getAuthUser } from "@/lib/auth/getAuthUser";
import { isPlatformCreatorEmail } from "@/lib/auth/requirePlatformCreator";
import { phase4Enabled, PREMIUM_LABELS } from "@/lib/billing/premium";
import type { DemoCapability } from "@/lib/billing/entitlements";
import { getTodayInBookingTimezone, parseBookingDateTime } from "@/lib/bookings/bookingTimezone";
import { supabaseAdmin } from "@/lib/supabase/admin";

type CostRow = {
  tenant_id: string; tenant_name: string; feature: DemoCapability; currency: string;
  operations: number; known_cost_minor: number; unknown_cost_count: number; credits: number;
};

function money(amount: number, currency = "RON") {
  return new Intl.NumberFormat("ro-RO", { style: "currency", currency, maximumFractionDigits: 4 }).format(amount);
}

export default async function PremiumCostsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  if (!phase4Enabled()) notFound();
  const user = await getAuthUser();
  if (!isPlatformCreatorEmail(user?.email)) redirect("/admin/dashboard");
  const { month } = await searchParams;
  const selected = typeof month === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(month) ? month
    : getTodayInBookingTimezone().slice(0, 7);
  const [year, monthNumber] = selected.split("-").map(Number);
  const next = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10);
  const window = { p_from: parseBookingDateTime(`${selected}-01`, "00:00").toISOString(),
    p_to: parseBookingDateTime(next, "00:00").toISOString() };
  const [costs, invoices] = await Promise.all([
    supabaseAdmin.rpc("frizeo3_premium_cost_summary", window),
    supabaseAdmin.rpc("frizeo3_premium_invoice_totals", window),
  ]);
  const rows = (costs.data ?? []) as CostRow[];
  const tenantCosts = new Map<string,{ name: string; ron: number; incomplete: boolean }>();
  const receipts = new Map(((invoices.data ?? []) as Array<{tenant_id: string; gross_ron: number}>)
    .map((invoice) => [invoice.tenant_id, invoice.gross_ron]));
  for (const row of rows) {
    const item = tenantCosts.get(row.tenant_id) ?? { name: row.tenant_name, ron: 0, incomplete: false };
    if (row.currency === "RON") item.ron += Number(row.known_cost_minor) / 100;
    if (row.unknown_cost_count > 0 || (row.currency !== "RON" && row.known_cost_minor > 0)) item.incomplete = true;
    tenantCosts.set(row.tenant_id, item);
  }
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Consum și costuri premium" subtitle="Super Admin · costuri atribuite pe salon, capabilitate și monedă." />
      <form className="flex flex-wrap items-end gap-3">
        <label className="text-sm">Luna<input type="month" name="month" defaultValue={selected}
          className="ml-2 rounded-lg border border-frz-line bg-frz-card p-2" /></label>
        <button className="rounded-lg border border-frz-line px-3 py-2 text-sm">Aplică</button>
      </form>
      {costs.error && <p role="status">Registrul de consum nu a putut fi încărcat.</p>}
      {!costs.error && rows.length === 0 && <p>Nu sunt operațiuni Premium Suite în perioada selectată.</p>}
      {rows.length > 0 && <div className="overflow-x-auto">
        <table className="w-full min-w-[42rem] text-left text-sm">
          <thead><tr className="border-b border-frz-line">
            {["Salon","Capabilitate","Operațiuni","Credite","Cost estimat","Cost necunoscut"].map((heading) => <th className="p-2" key={heading}>{heading}</th>)}
          </tr></thead>
          <tbody>{rows.map((row) => <tr key={`${row.tenant_id}:${row.feature}:${row.currency}`} className="border-b border-frz-line">
            <td className="p-2">{row.tenant_name}</td><td className="p-2">{PREMIUM_LABELS[row.feature]}</td>
            <td className="p-2">{row.operations}</td><td className="p-2">{row.credits}</td>
            <td className="p-2">{row.currency === "UNK" ? "—" : money(row.known_cost_minor / 100, row.currency)}</td>
            <td className="p-2">{row.unknown_cost_count}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      {tenantCosts.size > 0 && <section className="space-y-3">
        <h2 className="text-lg font-semibold">Facturare și costuri directe</h2>
        <p className="text-sm text-frz-muted">Diferența orientativă folosește valoarea brută a facturilor emise în staging și costurile directe estimate în RON, înainte de taxe, rambursări și cheltuieli fixe.</p>
        <ul className="space-y-2">{[...tenantCosts].map(([id, cost]) => {
          const gross = receipts.get(id);
          return <li key={id} className="rounded-lg border border-frz-line p-3 text-sm">
            <strong>{cost.name}</strong> · {gross == null ? "Facturare nedisponibilă" : `Facturat ${money(gross)}`}
            {(!cost.incomplete && gross != null) ? ` · Diferență estimată ${money(gross - cost.ron)}`
              : " · Date insuficiente pentru estimarea diferenței"}
          </li>;
        })}</ul>
      </section>}
    </div>
  );
}
