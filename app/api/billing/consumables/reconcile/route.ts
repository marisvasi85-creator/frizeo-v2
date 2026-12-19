import { NextResponse } from "next/server";
import { hostnameFromRequest, isStagingHostname } from "@/lib/app/environment";
import { isAuthError, requireTenantAccess } from "@/lib/auth/requireTenantAccess";
import { consumablesEnabled } from "@/lib/billing/consumables/config";
import { reconcileTestCredits } from "@/lib/billing/consumables/stripe";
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
  const limited = await enforceRateLimit(request, { bucket: "credit-reconcile", identifier: auth.tenantId, limit: 4, windowSeconds: 60 });
  if (limited) return limited;
  try {
    await reconcileTestCredits(auth.tenantId);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Stripe nu a putut fi verificat momentan." }, { status: 503 });
  }
}
