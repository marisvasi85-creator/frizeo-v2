import "server-only";
import { cache } from "react";
import { isIsolatedStaging } from "@/lib/billing/phase1";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { connectConfigured, connectEntitled } from "./testMode";

export type PaymentQuote = {
  service_id: string;
  tenant_id: string;
  mode: "fixed" | "percentage" | "full";
  version: number;
  amount_minor: number | null;
  account_ready: boolean;
  ready: boolean;
};

export const getPaymentQuotes = cache(async (barberId: string) => {
  if (!isIsolatedStaging()) return [];
  const { data, error } = await supabaseAdmin.rpc("frizeo5_payment_quotes", { p_barber: barberId });
  if (error) throw new Error("payment_quote_unavailable");
  const rows = (data ?? []) as Omit<PaymentQuote, "ready">[];
  const entitled = rows.length > 0 && connectConfigured() && await connectEntitled(rows[0].tenant_id);
  return rows.map((quote) => ({
    ...quote,
    ready: entitled && quote.account_ready && quote.amount_minor != null,
  }));
});
