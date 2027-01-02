import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";
import { consumablesEnabled, monthlyCreditsEnabled, type Wallet } from "./config";

type CreditWallet = Wallet | "assistant" | "email";
export type WalletBalance = {
  wallet: CreditWallet;
  available: number;
  monthly: number;
  topup: number;
  promo: number;
};

function assertEnabled() {
  if (!consumablesEnabled()) throw new Error("consumables_disabled");
}

function assertMonthlyLedger() {
  if (!consumablesEnabled() && !monthlyCreditsEnabled()) throw new Error("consumables_disabled");
}

export async function creditBalances(tenantId: string): Promise<WalletBalance[]> {
  assertMonthlyLedger();
  const { data, error } = await supabaseAdmin.rpc("frizeo3_credit_balance", { p_tenant: tenantId });
  if (error) throw error;
  return data ?? [];
}

export async function grantMonthlyCredits(input: {
  tenantId: string; ref: string; expiresAt: string; eventId: string; whatsApp: number; ai: number;
}) {
  assertEnabled();
  const { error } = await supabaseAdmin.rpc("frizeo3_credit_monthly", {
    p_tenant: input.tenantId, p_ref: input.ref, p_expiry: input.expiresAt,
    p_event: input.eventId, p_whatsapp: input.whatsApp, p_ai: input.ai,
  });
  if (error) throw error;
}

export async function reserveCredit(tenantId: string, wallet: CreditWallet, key: string, units = 1): Promise<string> {
  assertMonthlyLedger();
  const { data, error } = await supabaseAdmin.rpc("frizeo3_credit_reserve", {
    p_tenant: tenantId, p_wallet: wallet, p_key: key, p_units: units,
  });
  if (error) throw error;
  return data;
}

export async function finishCredit(
  tenantId: string, wallet: CreditWallet, key: string, state: "settled" | "released" | "uncertain",
) {
  assertMonthlyLedger();
  const { error } = await supabaseAdmin.rpc("frizeo3_credit_finish", {
    p_tenant: tenantId, p_wallet: wallet, p_key: key, p_state: state,
  });
  if (error) throw error;
}
