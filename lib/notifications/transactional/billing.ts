import "server-only";
import {resolveEntitlements,decideEntitlement} from "@/lib/billing/entitlements";
import {getCurrentPlan} from "@/lib/billing/getCurrentPlan";
import {phase1Enabled} from "@/lib/billing/phase1";
import {reserveCredit,finishCredit} from "@/lib/billing/consumables/ledger";
import type {Ledger} from "./engine";

export const whatsappLedger:Ledger={
  async reserve(tenant,key) {
    if (!phase1Enabled()) return "disabled";
    const access=resolveEntitlements(await getCurrentPlan(tenant),true);
    if (!decideEntitlement(access,"whatsapp_transactional").allowed) return "disabled";
    return reserveCredit(tenant,"whatsapp",key);
  },
  async finish(tenant,key,state) {
    return finishCredit(tenant,"whatsapp",key,state);
  }
};
