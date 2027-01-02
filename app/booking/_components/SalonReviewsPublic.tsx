"use client";

import { useState } from "react";
import { formatReviewDate } from "@/lib/reviews/eligibility";
import { publicReviewerName } from "@/lib/reviews/displayName";
import type { SalonReview, SalonReviewSummary } from "@/lib/reviews/salonReviews";

function Stars({ rating }: { rating: number }) {
  const filled = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <span className="font-medium">
      {"★".repeat(filled)}
      <span className="text-frz-muted">{"★".repeat(Math.max(0, 5 - filled))}</span>
    </span>
  );
}

export function SalonReviewScore({
  summary,
  salonWide = false,
}: {
  summary: SalonReviewSummary;
  salonWide?: boolean;
}) {
  if (summary.count === 0 || summary.average == null) return null;
  const noun = summary.count === 1 ? "recenzie" : "recenzii";
  return (
    <p className="text-amber-600 mt-2 font-medium">
      ★ {summary.average.toFixed(1)} · {summary.count} {noun}
      {salonWide ? " ale salonului" : ""}
    </p>
  );
}

function ReviewItem({ review, barber }: { review: SalonReview; barber: boolean }) {
  return (
    <li className="border-t border-frz-line/50 pt-4 first:border-0 first:pt-0">
      <p className="font-medium">
        <Stars rating={review.rating} />
        <span className="ml-2 text-frz-ink">
          {publicReviewerName(review.author_name)}
        </span>
      </p>
      <p className="text-xs text-frz-muted mt-1">
        {formatReviewDate(review.created_at)}
        {review.verification && (review.verification === "author" ? " · Autor verificat" : " · Programare verificată")}
      </p>
      {review.comment ? (
        <p className="text-frz-muted mt-1 text-sm whitespace-pre-wrap break-words">
          {review.comment}
        </p>
      ) : null}
      {review.owner_reply ? (
        <div className="mt-3 rounded-xl bg-frz-fog px-3 py-2">
          <p className="text-xs font-semibold text-frz-ink">{barber ? "Răspunsul frizerului" : "Răspunsul salonului"}</p>
          <p className="text-sm text-frz-muted mt-1 whitespace-pre-wrap break-words">
            {review.owner_reply}
          </p>
        </div>
      ) : null}
    </li>
  );
}

export default function SalonReviewsPublic({
  summary,
  salonSlug,
  barberId,
}: {
  summary: SalonReviewSummary;
  salonSlug?: string;
  barberId?: string;
}) {
  const [reviews, setReviews] = useState(summary.reviews);
  const [loading, setLoading] = useState(false);
  if (reviews.length === 0) return null;
  const canLoadMore = Boolean(salonSlug) && reviews.length < summary.count;

  async function loadMore() {
    if (!salonSlug || loading) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/reviews/public?slug=${encodeURIComponent(salonSlug)}&offset=${reviews.length}${barberId ? `&barber=${encodeURIComponent(barberId)}` : ""}`,
      );
      const data = await res.json();
      const next = Array.isArray(data.reviews) ? data.reviews : [];
      setReviews((current) => {
        const seen = new Set(current.map((review) => review.id));
        return [
          ...current,
          ...next.filter((review: SalonReview) => !seen.has(review.id)),
        ];
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-frz-card rounded-2xl border border-frz-line p-6 space-y-4">
      <h2 className="text-2xl font-semibold">{barberId ? "Recenziile frizerului" : "Recenzii"}</h2>
      <ul className="space-y-4">
        {reviews.map((review) => (
          <ReviewItem key={review.id} review={review} barber={Boolean(barberId)} />
        ))}
      </ul>
      {canLoadMore ? (
        <button
          type="button"
          onClick={loadMore}
          disabled={loading}
          className="text-sm font-medium underline disabled:opacity-60"
        >
          {loading ? "Se încarcă..." : "Vezi mai multe recenzii"}
        </button>
      ) : null}
    </div>
  );
}
