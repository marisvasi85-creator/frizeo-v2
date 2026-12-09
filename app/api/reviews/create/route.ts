import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sanitizeReviewComment } from "@/lib/reviews/comment";
import { hasSalonReviewsTable } from "@/lib/reviews/salonReviews";
import { canClientLeaveReview } from "@/lib/reviews/eligibility";
import { findBookingByReviewCredential } from "@/lib/reviews/reviewAccess";
import { notifyOwnersOfNewReview } from "@/lib/reviews/reviewInvites";

export async function POST(req: Request) {
  try {
    if (!(await hasSalonReviewsTable())) {
      return NextResponse.json(
        { error: "Recenziile nu sunt activate încă." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const token = String(body.token || "").trim();
    const rating = Number(body.rating);
    const parsedComment = sanitizeReviewComment(body.comment);
    if (!parsedComment.ok) {
      return NextResponse.json({ error: parsedComment.message }, { status: 400 });
    }
    const comment = parsedComment.comment;

    if (!token) {
      return NextResponse.json({ error: "Token lipsă." }, { status: 400 });
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Alege o notă între 1 și 5." },
        { status: 400 }
      );
    }

    const found = await findBookingByReviewCredential(token);
    const booking = found?.booking;

    if (!booking?.tenant_id) {
      return NextResponse.json(
        { error: "Programarea nu a fost găsită." },
        { status: 404 }
      );
    }

    const decision = canClientLeaveReview({
      status: booking.status,
      date: booking.date,
      end_time: booking.end_time,
      expires_at: booking.expires_at,
    });
    if (!decision.ok) {
      return NextResponse.json({ error: decision.message }, { status: 400 });
    }

    const { data: existing } = await supabaseAdmin
      .from("salon_reviews")
      .select("id")
      .eq("booking_id", booking.id)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: "Ai lăsat deja o recenzie pentru această programare." },
        { status: 409 }
      );
    }

    const authorName =
      (typeof booking.client_name === "string" &&
        booking.client_name.trim()) ||
      "Client";

    const { error: insertError } = await supabaseAdmin
      .from("salon_reviews")
      .insert({
        tenant_id: booking.tenant_id,
        booking_id: booking.id,
        rating: Math.round(rating),
        author_name: authorName.slice(0, 80),
        comment: comment || null,
        approved: true,
      });

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json(
          { error: "Ai lăsat deja o recenzie pentru această programare." },
          { status: 409 },
        );
      }
      console.error("review insert:", insertError.code ?? "insert_failed");
      return NextResponse.json(
        { error: "Nu am putut salva recenzia." },
        { status: 500 }
      );
    }

    const { data: tenant } = await supabaseAdmin
      .from("tenants")
      .select("name")
      .eq("id", booking.tenant_id)
      .maybeSingle();
    await notifyOwnersOfNewReview(
      booking.tenant_id,
      (typeof tenant?.name === "string" && tenant.name.trim()) || "salon",
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("review POST:", err);
    return NextResponse.json({ error: "Eroare server." }, { status: 500 });
  }
}
