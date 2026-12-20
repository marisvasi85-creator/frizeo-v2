import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ensureBookingClientTokens } from "@/lib/bookings/ensureBookingClientTokens";
import { bookingClientUrls } from "@/lib/bookings/bookingClientUrls";
import { buildClientCalendarLinks } from "@/lib/calendar/buildClientCalendarLinks";
import { fetchResolvedBarberLocation } from "@/lib/location/fetchResolvedBarberLocation";
import { hasSalonReviewsTable } from "@/lib/reviews/salonReviews";
import { canClientLeaveReview } from "@/lib/reviews/eligibility";
import { ensureReviewToken } from "@/lib/reviews/reviewAccess";
import { evaluateReviewRequest, recordProactiveReviewAsk } from "@/lib/reviews/reviewSubject";
import { isIsolatedStaging } from "@/lib/billing/phase1";
import { paymentForBooking } from "@/lib/payments/bookingPayments";

/**
 * Meta for confirmed page: review link + add-to-calendar links.
 * Requires cancel_token (`t`) so booking UUID alone cannot mint cancel/review links.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const token = searchParams.get("t");

  if (!id || !token) {
    return NextResponse.json({ error: "Date incomplete" }, { status: 400 });
  }

  const tokens = await ensureBookingClientTokens(id);
  if (!tokens?.cancel_token || tokens.cancel_token !== token) {
    return NextResponse.json({ error: "Negăsit" }, { status: 404 });
  }
  if (isIsolatedStaging()) {
    const payment = await paymentForBooking(id);
    if (payment && payment.status !== "paid") return NextResponse.json({ error: "Plata nu este confirmată." }, { status: 409 });
  }

  let reviewUrl: string | null = null;

  let googleCalendarUrl: string | null = null;
  let icsUrl: string | null = null;

  const { data: booking } = await supabaseAdmin
    .from("bookings")
    .select(
      "id, date, start_time, end_time, client_notes, client_email, client_phone, barber_id, tenant_id, barber_service_id, status",
    )
    .eq("id", id)
    .maybeSingle();

  if (booking && (await hasSalonReviewsTable())) {
    const decision = canClientLeaveReview({
      status: booking.status,
      date: booking.date,
      end_time: booking.end_time,
    });
    if (decision.ok && booking.tenant_id) {
      const evaluation = await evaluateReviewRequest({
        tenantId: booking.tenant_id,
        bookingId: booking.id,
        email: booking.client_email,
        phone: booking.client_phone,
        channel: "confirmation",
      });
      if (evaluation.decision.action === "create") {
        const reviewToken = await ensureReviewToken(booking.id);
        if (reviewToken) {
          reviewUrl = `/review/${reviewToken}`;
          await recordProactiveReviewAsk({
            tenantId: booking.tenant_id,
            subjectKey: evaluation.subjectKey,
            bookingId: booking.id,
            channel: "confirmation",
          });
        }
      }
    }
    // The dedicated link may be shown before the visit; the review page itself
    // remains the authority and rejects submission until the appointment ended.
    if (!reviewUrl) {
      const reviewToken = await ensureReviewToken(booking.id);
      if (reviewToken) reviewUrl = `/review/${reviewToken}`;
    }
  }

  if (
    booking &&
    booking.status !== "cancelled" &&
    booking.date &&
    booking.start_time &&
    booking.end_time
  ) {
    const [{ data: barber }, { data: service }, location] = await Promise.all([
      supabaseAdmin
        .from("barbers")
        .select("display_name")
        .eq("id", booking.barber_id)
        .maybeSingle(),
      supabaseAdmin
        .from("barber_services")
        .select("display_name, name")
        .eq("id", booking.barber_service_id)
        .maybeSingle(),
      fetchResolvedBarberLocation(booking.barber_id, booking.tenant_id),
    ]);

    const { cancelUrl, rescheduleUrl } = bookingClientUrls(tokens);
    const links = buildClientCalendarLinks({
      bookingId: booking.id,
      serviceName: service?.display_name || service?.name || "Programare",
      barberName: barber?.display_name || "Frizer",
      date: booking.date,
      startTime: booking.start_time,
      endTime: booking.end_time,
      cancelToken: tokens.cancel_token,
      locationAddress: location?.formattedAddress,
      notes: booking.client_notes,
      cancelUrl,
      rescheduleUrl,
    });

    googleCalendarUrl = links.googleUrl;
    icsUrl = links.icsUrl;
  }

  return NextResponse.json({
    reviewUrl,
    googleCalendarUrl,
    icsUrl,
  });
}
