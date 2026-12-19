import { NextResponse } from "next/server";
import { hostnameFromRequest, isStagingHostname } from "@/lib/app/environment";
import { isAuthError, requireTenantAccess } from "@/lib/auth/requireTenantAccess";
import { consumablesEnabled, isWallet } from "@/lib/billing/consumables/config";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { enforceRateLimit } from "@/lib/security/rateLimit";

export async function POST(request: Request) {
  if (!consumablesEnabled() || !isStagingHostname(hostnameFromRequest(request))) {
    return NextResponse.json({ error: "Indisponibil." }, { status: 404 });
  }
  if (request.headers.get("origin") !== "https://staging.frizeo.ro") {
    return NextResponse.json({ error: "Origine neacceptată." }, { status: 403 });
  }
  const auth = await requireTenantAccess(["owner"]);
  if (isAuthError(auth)) return auth;
  const limited = await enforceRateLimit(request, { bucket: "credit-simulation", identifier: auth.tenantId, limit: 10, windowSeconds: 60 });
  if (limited) return limited;
  const body = await request.json().catch(() => null);
  if (!body || !isWallet(body.wallet) || typeof body.requestId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.requestId)) {
    return NextResponse.json({ error: "Sold sau identificator invalid." }, { status: 400 });
  }
  const { data, error } = await supabaseAdmin.rpc("frizeo3_credit_simulate", {
    p_tenant: auth.tenantId, p_wallet: body.wallet, p_request: body.requestId,
  });
  if (error) return NextResponse.json({ error: "Simularea este indisponibilă." }, { status: 503 });
  if (data === "insufficient") return NextResponse.json({ error: "Soldul ales nu are credite." }, { status: 402 });
  return NextResponse.json({ ok: true });
}
