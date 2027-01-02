import { NextResponse } from "next/server";
import { isStagingBackgroundJobsEnabled } from "@/lib/app/environment";
import { phase4Enabled } from "@/lib/billing/premium";
import { salonEmailRun } from "@/lib/frizeo-email/salonDelivery";
import { isAuthorizedMarketingWorker } from "@/lib/frizeo-email/workerAuth";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  if (!phase4Enabled() || !isStagingBackgroundJobsEnabled() ||
      process.env.FRIZEO_3_PREMIUM_AUTOMATION_WORKER !== "true") return new NextResponse(null, { status: 404 });
  if (!request.headers.get("authorization")?.startsWith("Bearer ") ||
      !isAuthorizedMarketingWorker(new Request(new URL(request.url).origin, { headers: request.headers }))) {
    return new NextResponse(null, { status: 401 });
  }
  const { data, error } = await supabaseAdmin.rpc("frizeo3_due_email_tenants", { p_limit: 10 });
  if (error) return new NextResponse(null, { status: 503 });
  const tenants = (data ?? []) as Array<{ tenant_id: string }>;
  const results = await Promise.allSettled(tenants.map(({ tenant_id }) => salonEmailRun(tenant_id)));
  return NextResponse.json({ processedTenants: results.filter((result) => result.status === "fulfilled").length,
    failedTenants: results.filter((result) => result.status === "rejected").length });
}
