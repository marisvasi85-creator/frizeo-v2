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
import { findActiveBarberReview } from "@/lib/reviews/barberReviews";
import { phase3Enabled } from "@/lib/marketplace/phase3";
import { authorReviewProof, digestReviewToken } from "@/lib/reviews/marketplaceReviews";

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
    const rating = body.rating == null ? null : Number(body.rating);
    const barberRating = body.barberRating == null ? null : Number(body.barberRating);
    const parsedComment = sanitizeReviewComment(body.comment);
    if (!parsedComment.ok) {
      return NextResponse.json({ error: parsedComment.message }, { status: 400 });
    }
    const comment = parsedComment.comment;

    if (!token) {
      return NextResponse.json({ error: "Token lipsă." }, { status: 400 });
    }

    const validSalonRating = rating != null && Number.isInteger(rating) && rating >= 1 && rating <= 5;
    const validBarberRating = barberRating != null && Number.isInteger(barberRating) && barberRating >= 1 && barberRating <= 5;
    if (!validSalonRating && !validBarberRating) {
      return NextResponse.json(
        { error: "Alege cel puțin o notă între 1 și 5." },
        { status: 400 }
      );
    }

    if (body.authorReview === true) {
      if (!phase3Enabled()) return new NextResponse(null, { status: 404 });
      const target = await authorReviewProof(token);
      if (!target || (validBarberRating && !target.barber)) {
        return NextResponse.json({ error: "Linkul este invalid sau a expirat." }, { status: 400 });
      }
      const { data, error } = await supabaseAdmin.rpc("frizeo3_save_review", {
        p_digest: digestReviewToken(token), p_booking: null, p_subject: null,
        p_name: typeof body.authorName === "string" ? body.authorName.slice(0, 80) : null,
        p_comment: comment || null,
        p_salon_rating: validSalonRating ? rating : null, p_barber_rating: validBarberRating ? barberRating : null,
      });
      if (error) return NextResponse.json({ error: "Nu am putut salva recenzia. Linkul poate fi expirat sau deja utilizat." }, { status: 409 });
      if (validSalonRating) {
        await suppressOpenReviewInvites({ tenantId: target.salon.id, subjectKey: data.subject, bookingId: null });
      }
      return NextResponse.json({ success: true, mode: data.mode, published: data.published });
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

    if (phase3Enabled()) {
      const { data, error } = await supabaseAdmin.rpc("frizeo3_save_review", {
        p_digest: null, p_booking: booking.id, p_subject: subjectKey,
        p_name: null, p_comment: comment || null,
        p_salon_rating: validSalonRating ? rating : null, p_barber_rating: validBarberRating ? barberRating : null,
      });
      if (error) {
        console.error("frizeo3 save booking review:", error.code);
        return NextResponse.json({ error: "Nu am putut salva recenzia." }, { status: 409 });
      }
      if (validSalonRating) {
        await suppressOpenReviewInvites({ tenantId: booking.tenant_id, subjectKey, bookingId: booking.id });
      }
      if (data.salonCreated) {
        const { data: tenant } = await supabaseAdmin.from("tenants").select("name").eq("id", booking.tenant_id).maybeSingle();
        await notifyOwnersOfNewReview(booking.tenant_id, tenant?.name || "salon");
      }
      return NextResponse.json({ success: true, mode: data.mode, published: data.published });
    }
    const existing = validSalonRating ? await findActiveSalonReview({
      tenantId: booking.tenant_id,
      bookingId: booking.id,
      subjectKey,
    }) : null;

    let published = true;
    let mode: "create" | "update" = "create";

    if (validSalonRating && existing) {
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
          rating: Math.round(rating!),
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
    } else if (validSalonRating) {
      const authorName =
        (typeof booking.client_name === "string" &&
          booking.client_name.trim()) ||
        "Client";
      const { error: insertError } = await supabaseAdmin
        .from("salon_reviews")
        .insert({
          tenant_id: booking.tenant_id,
          booking_id: booking.id,
          rating: Math.round(rating!),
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
              rating: Math.round(rating!),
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

    if (validBarberRating && booking.barber_id) {
      const currentBarber = await findActiveBarberReview({
        tenantId: booking.tenant_id,
        barberId: booking.barber_id,
        bookingId: booking.id,
        subjectKey,
      });
      if (currentBarber) {
        await supabaseAdmin.from("barber_review_revisions").insert({
          tenant_id: booking.tenant_id,
          review_id: currentBarber.id,
          rating: currentBarber.rating,
          comment: currentBarber.comment,
        });
        const { error } = await supabaseAdmin
          .from("barber_reviews")
          .update({ rating: Math.round(barberRating!), comment: comment || null })
          .eq("id", currentBarber.id)
          .eq("tenant_id", booking.tenant_id)
          .eq("barber_id", booking.barber_id);
        if (error) return NextResponse.json({ error: "Nu am putut salva evaluarea frizerului." }, { status: 500 });
      } else {
        const authorName =
          (typeof booking.client_name === "string" && booking.client_name.trim()) || "Client";
        const { error } = await supabaseAdmin.from("barber_reviews").insert({
          tenant_id: booking.tenant_id,
          barber_id: booking.barber_id,
          booking_id: booking.id,
          subject_key: subjectKey,
          rating: Math.round(barberRating!),
          comment: comment || null,
          author_name: authorName.slice(0, 80),
          approved: true,
          active: true,
        });
        if (error?.code === "23505") {
          const raced = await findActiveBarberReview({
            tenantId: booking.tenant_id,
            barberId: booking.barber_id,
            bookingId: booking.id,
            subjectKey,
          });
          if (raced) {
            await supabaseAdmin
              .from("barber_reviews")
              .update({ rating: Math.round(barberRating!), comment: comment || null })
              .eq("id", raced.id)
              .eq("tenant_id", booking.tenant_id);
          }
        } else if (error) {
          return NextResponse.json({ error: "Nu am putut salva evaluarea frizerului." }, { status: 500 });
        }
      }
    }

    if (validSalonRating) {
      await suppressOpenReviewInvites({
        tenantId: booking.tenant_id,
        subjectKey,
        bookingId: booking.id,
      });
    }

    if (validSalonRating && mode === "create") {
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
