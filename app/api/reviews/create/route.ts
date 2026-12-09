import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sanitizeReviewComment } from "@/lib/reviews/comment";
import { hasSalonReviewsTable } from "@/lib/reviews/salonReviews";
import { canClientLeaveReview } from "@/lib/reviews/eligibility";
import { findBookingByReviewCredential } from "@/lib/reviews/reviewAccess";
import { notifyOwnersOfNewReview } from "@/lib/reviews/reviewInvites";
import {
  findActiveSalonReview,
  resolveReviewSubjectKey,
  suppressOpenReviewInvites,
} from "@/lib/reviews/reviewSubject";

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

    const subjectKey = await resolveReviewSubjectKey({
      tenantId: booking.tenant_id,
      email: booking.client_email,
      phone: booking.client_phone,
    });
    const existing = await findActiveSalonReview({
      tenantId: booking.tenant_id,
      bookingId: booking.id,
      subjectKey,
    });

    let published = true;
    let mode: "create" | "update" = "create";

    if (existing) {
      const { data: current } = await supabaseAdmin
        .from("salon_reviews")
        .select("id, rating, comment, approved")
        .eq("id", existing.id)
        .eq("tenant_id", booking.tenant_id)
        .maybeSingle();
      if (!current?.id) {
        return NextResponse.json(
          { error: "Nu am putut salva recenzia." },
          { status: 500 },
        );
      }
      await supabaseAdmin.from("salon_review_revisions").insert({
        tenant_id: booking.tenant_id,
        review_id: current.id,
        rating: current.rating,
        comment: current.comment,
      });
      const { error: updateError } = await supabaseAdmin
        .from("salon_reviews")
        .update({
          rating: Math.round(rating),
          comment: comment || null,
          approved: current.approved !== false,
        })
        .eq("id", current.id)
        .eq("tenant_id", booking.tenant_id);
      if (updateError) {
        console.error("review update:", updateError.code ?? "update_failed");
        return NextResponse.json(
          { error: "Nu am putut salva recenzia." },
          { status: 500 },
        );
      }
      published = current.approved !== false;
      mode = "update";
    } else {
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
          active: true,
          subject_key: subjectKey,
        });

      if (insertError) {
        if (insertError.code === "23505") {
          const raced = await findActiveSalonReview({
            tenantId: booking.tenant_id,
            bookingId: booking.id,
            subjectKey,
          });
          if (!raced) {
            return NextResponse.json(
              { error: "Ai lăsat deja o recenzie pentru acest salon." },
              { status: 409 },
            );
          }
          const { error: racedUpdate } = await supabaseAdmin
            .from("salon_reviews")
            .update({
              rating: Math.round(rating),
              comment: comment || null,
            })
            .eq("id", raced.id)
            .eq("tenant_id", booking.tenant_id);
          if (racedUpdate) {
            return NextResponse.json(
              { error: "Nu am putut salva recenzia." },
              { status: 500 },
            );
          }
          published = raced.approved;
          mode = "update";
        } else {
          console.error("review insert:", insertError.code ?? "insert_failed");
          return NextResponse.json(
            { error: "Nu am putut salva recenzia." },
            { status: 500 },
          );
        }
      }
    }

    await suppressOpenReviewInvites({
      tenantId: booking.tenant_id,
      subjectKey,
      bookingId: booking.id,
    });

    if (mode === "create") {
      const { data: tenant } = await supabaseAdmin
        .from("tenants")
        .select("name")
        .eq("id", booking.tenant_id)
        .maybeSingle();
      await notifyOwnersOfNewReview(
        booking.tenant_id,
        (typeof tenant?.name === "string" && tenant.name.trim()) || "salon",
      );
    }

    return NextResponse.json({ success: true, mode, published });
  } catch (err) {
    console.error("review POST:", err);
    return NextResponse.json({ error: "Eroare server." }, { status: 500 });
  }
}
