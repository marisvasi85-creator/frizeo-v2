import { NextResponse } from "next/server";
import { getAppUrl } from "@/lib/app/getAppUrl";
import { sendEmail } from "@/lib/email/email";
import { phase3Enabled } from "@/lib/marketplace/phase3";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isValidEmail } from "@/lib/auth/credentials";
import { authorReviewTarget, digestReviewToken } from "@/lib/reviews/marketplaceReviews";
import { escapeHtml, generateReviewToken } from "@/lib/reviews/reviewLinks";

export async function POST(request: Request) {
  if (!phase3Enabled()) return new NextResponse(null, { status: 404 });
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 200 || !isValidEmail(email)) {
    return NextResponse.json({ error: "Introdu o adresă de email validă." }, { status: 400 });
  }
  const generic = () => NextResponse.json({ message: "Dacă solicitarea este eligibilă, vei primi un link de confirmare pe email." });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  for (const [bucket, identifier, limit] of [
    ["author-review-ip", ip, 8],
    ["author-review-address", email, 3],
  ] as const) {
    const result = await supabaseAdmin.rpc("consume_api_rate_limit", {
      p_bucket: bucket, p_identifier_hash: digestReviewToken(identifier), p_limit: limit, p_window_seconds: 3600,
    });
    if (result.error) return NextResponse.json({ error: "Încearcă din nou mai târziu." }, { status: 503 });
    if (result.data !== true) return NextResponse.json({ error: "Prea multe solicitări. Încearcă din nou mai târziu." }, { status: 429 });
  }
  const target = await authorReviewTarget(
    typeof body.salon === "string" ? body.salon : "",
    typeof body.barber === "string" ? body.barber : undefined,
  );
  if (!target) return generic();
  const allowlist = (process.env.FRIZEO_3_STAGING_REVIEW_EMAILS ?? "").toLowerCase().split(",").map((address) => address.trim());
  if (!allowlist.includes(email)) return generic();

  const token = generateReviewToken();
  const digest = digestReviewToken(token);
  await supabaseAdmin.from("frizeo3_author_review_tokens").delete().lt("expires_at", new Date().toISOString());
  const { error } = await supabaseAdmin.from("frizeo3_author_review_tokens").insert({
    digest, email, tenant_id: target.salon.id, barber_id: target.barber?.id ?? null,
  });
  if (error) return NextResponse.json({ error: "Linkul nu a putut fi pregătit." }, { status: 503 });
  try {
    const url = new URL(`/review/author/${token}`, getAppUrl());
    await sendEmail({
      to: email, subject: "Confirmă adresa pentru recenzia Frizeo",
      html: `<p>Ai solicitat o recenzie pentru ${escapeHtml(target.salon.name)}.</p><p><a href="${escapeHtml(url.toString())}">Confirmă adresa și lasă recenzia</a></p><p>Linkul este valabil 30 de minute. Dacă nu ai solicitat recenzia, ignoră mesajul.</p>`,
    });
  } catch {
    await supabaseAdmin.from("frizeo3_author_review_tokens").delete().eq("digest", digest);
    return NextResponse.json({ error: "Emailul nu a putut fi trimis." }, { status: 503 });
  }
  return generic();
}
