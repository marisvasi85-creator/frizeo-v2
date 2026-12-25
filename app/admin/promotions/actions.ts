"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { isPlatformAdminEmail,requirePlatformAdmin } from "@/lib/auth/requirePlatformAdmin";
import { phase1Enabled } from "@/lib/billing/phase1";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { z } from "zod";

export async function activate(form:FormData) {
  const session=await getAdminSession();
  const kind=z.enum(["welcome","reports"]).parse(form.get("kind"));
  if (!phase1Enabled() || session?.role!=="owner" || !session.tenantId) throw Error("forbidden");
  const {data,error}=await supabaseAdmin.rpc("phase6_promotion",{p_tenant:session.tenantId,
    p_actor:session.user.id,p_kind:kind,p_request:z.string().uuid().parse(form.get("request"))});
  if (error || !["ok","claimed","duplicate"].includes(data)) throw Error("Oferta nu este disponibilă acum.");
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/billing");
}

export async function manage(form:FormData) {
  if (!phase1Enabled()) throw Error("forbidden");
  const auth=await requirePlatformAdmin();
  if (!auth.ok || !isPlatformAdminEmail(auth.email)) throw Error("forbidden");
  const kind=z.enum(["config","pro","manual","revoke"]).parse(form.get("kind"));
  const uuid=z.string().uuid();
  const units=(key:string,max=100000)=>z.coerce.number().int().min(0).max(max).parse(form.get(key));
  const credits=Object.fromEntries(["whatsapp","sms","marketing_ai","assistant","email"].map(w=>[w,units(w)]));
  const cost_bani=units("cost_bani",100000000)||null;
  const p_data=kind==="config" ? {enabled:form.has("enabled"),credits,cost_bani,
    valid_days:units("valid_days",365),minimum_visits:units("minimum_visits",10),
    budget_bani:units("budget_bani",100000000),beneficiaries:units("beneficiaries"),automation_limit:units("automation_limit",100)}
    : kind==="revoke" ? {target:uuid.parse(form.get("target"))} : kind==="manual" ? {cost_bani,credits} : {cost_bani};
  if ((kind==="config" || kind==="manual") && !Object.values(credits).some(Boolean)) throw Error("empty_grant");
  const {error,data}=await supabaseAdmin.rpc("phase6_promotion",{p_actor:auth.userId,p_kind:kind,p_data,
    p_tenant:kind==="config"?auth.userId:uuid.parse(form.get("tenant")),p_request:uuid.parse(form.get("request"))});
  revalidatePath("/admin/promotions");
  redirect("/admin/promotions?result="+(error?"error":encodeURIComponent(data)));
}
