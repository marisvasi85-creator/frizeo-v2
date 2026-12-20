import { zonedDateTimeToUtcMs } from "@/lib/bookings/bookingTimezone";

export type ReviewRecord = {
  id: string;
  tenantId: string;
  rating: number;
  authorName: string;
  comment: string | null;
  createdAt: string;
  approved: boolean;
  bookingId: string | null;
  bookingStatus: string | null;
  barberName: string | null;
  /** Display only. Never included in the public average. */
  ownerReply?: string | null;
  /** Older rows kept for history are not public. */
  active?: boolean;
  verification?: "booking" | "author";
};

export type PublicReviewSummary = {
  count: number;
  average: number | null;
  reviews: ReviewRecord[];
};

export const REVIEW_LINK_VALID_DAYS = 90;

export function isCancelledBookingStatus(
  status: string | null | undefined,
): boolean {
  return status === "cancelled";
}

/** Statuses that represent a visit the client actually had. */
export function isReviewableBookingStatus(
  status: string | null | undefined,
): boolean {
  return status === "confirmed" || status === "completed";
}

export function isValidPublicRating(rating: number): boolean {
  return Number.isInteger(rating) && rating >= 1 && rating <= 5;
}

/**
 * Public only for this salon, with a valid approved rating.
 * A cancelled visit stays stored but is excluded.
 * A booking id that cannot be confirmed inside this salon is excluded too.
 */
export function isPublicSalonReview(
  review: ReviewRecord,
  tenantId: string,
): boolean {
  if (review.tenantId !== tenantId || !review.approved || review.active === false) return false;
  if (!isValidPublicRating(review.rating)) return false;
  if (review.verification === "author") return review.bookingId === null;
  if (!isReviewableBookingStatus(review.bookingStatus)) return false;
  if (review.bookingId && !review.bookingStatus) return false;
  return true;
}

export function hasBookingEnded(
  date: string,
  endTime: string,
  now: Date = new Date(),
): boolean {
  const day = date.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  return now.getTime() >= zonedDateTimeToUtcMs(day, endTime);
}

export type ReviewBookingFacts = {
  status: string | null;
  date: string | null;
  end_time: string | null;
  expires_at?: string | null;
};

export function bookingEndUtcMs(
  date: string | null | undefined,
  endTime: string | null | undefined,
): number | null {
  const day = date?.trim().slice(0, 10) ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !endTime) return null;
  const end = zonedDateTimeToUtcMs(day, endTime);
  return Number.isFinite(end) ? end : null;
}

export function reviewLinkExpiresAtMs(
  date: string | null | undefined,
  endTime: string | null | undefined,
): number | null {
  const end = bookingEndUtcMs(date, endTime);
  if (end == null) return null;
  return end + REVIEW_LINK_VALID_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * One place for "may this booking receive a salon review?".
 * Confirmed and completed visits qualify after the end time, for 90 days.
 * Pending, cancelled, no-show and unknown statuses do not.
 */
export function canClientLeaveReview(
  booking: ReviewBookingFacts,
  now: Date = new Date(),
): { ok: true } | { ok: false; message: string } {
  if (isCancelledBookingStatus(booking.status)) {
    return {
      ok: false,
      message: "Nu poți lăsa recenzie pentru o programare anulată.",
    };
  }

  if (booking.status === "no_show") {
    return {
      ok: false,
      message:
        "Nu poți lăsa recenzie pentru o programare la care clientul nu s-a prezentat.",
    };
  }

  if (booking.status === "pending") {
    const expires = booking.expires_at
      ? new Date(booking.expires_at).getTime()
      : NaN;
    if (Number.isFinite(expires) && expires <= now.getTime()) {
      return {
        ok: false,
        message: "Programarea nu a fost confirmată.",
      };
    }
    return {
      ok: false,
      message: "Poți lăsa recenzia după încheierea programării.",
    };
  }

  if (!isReviewableBookingStatus(booking.status)) {
    return {
      ok: false,
      message: "Programarea nu este eligibilă pentru o recenzie.",
    };
  }

  if (
    !booking.date ||
    !booking.end_time ||
    !hasBookingEnded(booking.date, booking.end_time, now)
  ) {
    return {
      ok: false,
      message: "Poți lăsa recenzia după încheierea programării.",
    };
  }

  const expiresAt = reviewLinkExpiresAtMs(booking.date, booking.end_time);
  if (expiresAt != null && now.getTime() > expiresAt) {
    return {
      ok: false,
      message: "Linkul de recenzie a expirat.",
    };
  }

  return { ok: true };
}

export function summarizePublicReviews(
  rows: ReviewRecord[],
  tenantId: string,
  limit: number,
): PublicReviewSummary {
  const eligible = rows
    .filter((review) => isPublicSalonReview(review, tenantId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const count = eligible.length;
  const average =
    count > 0
      ? Math.round(
          (eligible.reduce((sum, review) => sum + Number(review.rating), 0) /
            count) *
            10,
        ) / 10
      : null;

  return {
    count,
    average,
    reviews: eligible.slice(0, Math.max(0, limit)),
  };
}

export function formatReviewDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ro-RO", {
    timeZone: "Europe/Bucharest",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}
