import { NextResponse } from "next/server";
import {
  getCurrentBarberId,
  isAuthError,
  requireTenantAccess,
} from "@/lib/auth/requireTenantAccess";
import { canClientLeaveReview } from "@/lib/reviews/eligibility";
import { proactiveReviewMessage } from "@/lib/reviews/reviewPolicy";
import { evaluateReviewRequest, recordProactiveReviewAsk } from "@/lib/reviews/reviewSubject";
import { canManageSalonReviews } from "@/lib/reviews/moderation";
import {
  buildReviewShare,
  loadInviteBooking,
  markReviewLinkCopied,
  markWhatsAppPrepared,
  sendManualReviewEmail,
} from "@/lib/reviews/reviewInvites";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireTenantAccess(["owner", "manager", "barber"]);
  if (isAuthError(auth)) return auth;

  const body = await req.json().catch(() => null);
  const bookingId = typeof body?.bookingId === "string" ? body.bookingId : "";
  const action = body?.action;
  if (!bookingId || !["email", "link", "whatsapp"].includes(action)) {
    return NextResponse.json({ error: "Date incomplete." }, { status: 400 });
  }

  if (auth.role === "barber") {
    const barberId = await getCurrentBarberId(auth.user.id, auth.tenantId);
    const booking = await loadInviteBooking(bookingId, auth.tenantId);
    if (!booking || booking.barber_id !== barberId) {
      return NextResponse.json({ error: "Nu poți solicita recenzia pentru această programare." }, { status: 403 });
    }
  } else if (!canManageSalonReviews(auth.role)) {
    return NextResponse.json({ error: "Nu ai acces." }, { status: 403 });
  }

  const booking = await loadInviteBooking(bookingId, auth.tenantId);
  if (!booking) {
    return NextResponse.json({ error: "Programarea nu a fost găsită." }, { status: 404 });
  }

  const evaluation = await evaluateReviewRequest({
    tenantId: auth.tenantId,
    bookingId: booking.id,
    email: booking.client_email,
    phone: booking.client_phone,
    channel: "manual",
  });
  if (evaluation.decision.action === "suppress") {
    return NextResponse.json(
      { error: proactiveReviewMessage(evaluation.decision.reason) },
      { status: 409 },
    );
  }

  const decision = canClientLeaveReview(booking);
  if (!decision.ok) {
    return NextResponse.json({ error: decision.message }, { status: 400 });
  }

  const { data: tenant } = await supabaseAdmin
    .from("tenants")
    .select("name")
    .eq("id", auth.tenantId)
    .maybeSingle();
  const salon = (typeof tenant?.name === "string" && tenant.name.trim()) || "salon";
  const share = await buildReviewShare(booking, salon);
  if (!share) {
    return NextResponse.json({ error: "Linkul nu a putut fi pregătit." }, { status: 500 });
  }

  if (action === "link") {
    await markReviewLinkCopied(booking);
    await recordProactiveReviewAsk({
      tenantId: auth.tenantId,
      subjectKey: evaluation.subjectKey,
      bookingId: booking.id,
      channel: "manual",
    });
    return NextResponse.json({
      reviewUrl: share.reviewUrl,
      message: "Linkul este gata de copiat. Copierea nu înseamnă că clientul l-a primit.",
    });
  }

  if (action === "whatsapp") {
    await markWhatsAppPrepared(booking);
    await recordProactiveReviewAsk({
      tenantId: auth.tenantId,
      subjectKey: evaluation.subjectKey,
      bookingId: booking.id,
      channel: "manual",
    });
    return NextResponse.json({
      reviewUrl: share.reviewUrl,
      whatsappUrl: share.whatsappUrl,
      message:
        "WhatsApp se deschide pe acest dispozitiv. Mesajul nu este marcat ca trimis sau livrat.",
    });
  }

  const sent = await sendManualReviewEmail(booking);
  if (!sent.ok) {
    return NextResponse.json({ error: sent.message }, { status: 400 });
  }
  return NextResponse.json({
    message:
      sent.status === "skipped"
        ? "Emailul nu a fost trimis: trimiterea este oprită în acest mediu."
        : "Emailul cu linkul de recenzie a fost trimis.",
    emailStatus: sent.status,
  });
}
