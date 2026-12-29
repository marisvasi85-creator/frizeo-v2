import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { enforceRateLimit } from "@/lib/security/rateLimit";
import { PUBLIC_REVIEW_REQUEST_MESSAGE } from "@/lib/reviews/invitePolicy";
import { findPublicReviewBooking, sendPublicReviewEmail } from "@/lib/reviews/reviewInvites";
import { getReviewSettings, hasReviewSettingsTable } from "@/lib/reviews/reviewSettings";

export const dynamic = "force-dynamic";

const EMAIL = /^[^\s@%]+@[^\s@%]+\.[^\s@%]+$/;

function generic() {
  return NextResponse.json({ message: PUBLIC_REVIEW_REQUEST_MESSAGE });
}

export async function POST(req: Request) {
  const limited = await enforceRateLimit(req, {
    bucket: "salon-review-request-ip",
    limit: 8,
    windowSeconds: 15 * 60,
  });
  if (limited) return limited;

  let body: { slug?: unknown; email?: unknown };
  try {
    body = await req.json();
  } catch {
    return generic();
  }

  const slug = typeof body.slug === "string" ? body.slug.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!slug || !EMAIL.test(email) || email.length > 200) {
    return NextResponse.json(
      { error: "Introdu adresa de email folosită la programare." },
      { status: 400 },
    );
  }

  const emailLimited = await enforceRateLimit(req, {
    bucket: "salon-review-request-email",
    limit: 3,
    windowSeconds: 60 * 60,
    identifier: `${slug}:${email}`,
  });
  if (emailLimited) return emailLimited;

  const salonLimited = await enforceRateLimit(req, {
    bucket: "salon-review-request-salon",
    limit: 30,
    windowSeconds: 60 * 60,
    identifier: slug,
  });
  if (salonLimited) return salonLimited;

  if (!(await hasReviewSettingsTable())) return generic();

  const { data: tenant } = await supabaseAdmin
    .from("tenants")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (!tenant?.id) return generic();

  const settings = await getReviewSettings(tenant.id);
  if (!settings?.publicRequestsEnabled) return generic();

  const booking = await findPublicReviewBooking({
    tenantId: tenant.id,
    email,
  });
  if (!booking) return generic();

  await sendPublicReviewEmail(booking);
  return generic();
}
