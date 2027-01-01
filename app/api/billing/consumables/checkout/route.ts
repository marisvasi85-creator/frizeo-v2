import { NextResponse } from "next/server";
import { isAuthError, requireTenantAccess } from "@/lib/auth/requireTenantAccess";
import { consumablesEnabled, stripeTestConfigured, topupPacks } from "@/lib/billing/consumables/config";
import { makeTopupSession } from "@/lib/billing/consumables/stripe";
import { enforceRateLimit } from "@/lib/security/rateLimit";
import { hostnameFromRequest, isStagingHostname } from "@/lib/app/environment";

export async function POST(request: Request) {
  if (!consumablesEnabled() || !isStagingHostname(hostnameFromRequest(request))) {
    return NextResponse.json({ error: "Indisponibil." }, { status: 404 });
  }
  if (request.headers.get("origin") !== "https://staging.frizeo.ro") {
    return NextResponse.json({ error: "Origine neacceptată." }, { status: 403 });
  }
  const auth = await requireTenantAccess(["owner"]);
  if (isAuthError(auth)) return auth;
  const limited = await enforceRateLimit(request, {
    bucket: "credit-topup",
    identifier: auth.tenantId,
    limit: 10,
    windowSeconds: 300,
  });
  if (limited) return limited;
  if (!stripeTestConfigured() || !auth.user.email) {
    return NextResponse.json({ error: "Stripe Test Mode nu este disponibil." }, { status: 503 });
  }
  const body = await request.json().catch(() => null);
  if (!body || !topupPacks().some(({ sku }) => sku === body.sku) ||
      typeof body.requestId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.requestId)) {
    return NextResponse.json({ error: "Pachet sau identificator invalid." }, { status: 400 });
  }
  try {
    const url = await makeTopupSession({ tenantId: auth.tenantId, email: auth.user.email, sku: body.sku, requestId: body.requestId });
    return NextResponse.json({ url });
  } catch (error) {
    console.error("[credit-topup] checkout unavailable", error instanceof Error ? error.name : "database_error");
    const conflict = error instanceof Error &&
      ["credit_order_conflict", "checkout_not_open", "credit_order_expired"].includes(error.message);
    return NextResponse.json({
      error: conflict ? "Sesiunea s-a închis. Încearcă o achiziție nouă." : "Plata de test nu a putut fi inițiată.",
    }, { status: conflict ? 409 : 503 });
  }
}
