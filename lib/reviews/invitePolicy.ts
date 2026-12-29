import {
  bookingEndUtcMs,
  canClientLeaveReview,
  type ReviewBookingFacts,
} from "@/lib/reviews/eligibility";

export const REVIEW_DELAY_MINUTES = [30, 60, 120, 1440] as const;
export type ReviewDelayMinutes = (typeof REVIEW_DELAY_MINUTES)[number];

/** Recovery window for the worker. Not a historical backfill. */
export const REVIEW_AUTO_LOOKBACK_MS = 36 * 60 * 60 * 1000;
export const REVIEW_EMAIL_COOLDOWN_MS = 12 * 60 * 60 * 1000;
export const REVIEW_INVITE_MAX_ATTEMPTS = 5;

export const PUBLIC_REVIEW_REQUEST_MESSAGE =
  "Dacă există o programare eligibilă asociată acestei adrese de email, vei primi un link pentru a lăsa o recenzie.";

export type ReviewSettingsSnapshot = {
  autoRequestsEnabled: boolean;
  delayMinutes: ReviewDelayMinutes;
  publicRequestsEnabled: boolean;
  notifyOwnerOnReview: boolean;
};

export const DEFAULT_REVIEW_SETTINGS: ReviewSettingsSnapshot = {
  autoRequestsEnabled: false,
  delayMinutes: 30,
  publicRequestsEnabled: true,
  notifyOwnerOnReview: true,
};

export function normalizeDelayMinutes(value: unknown): ReviewDelayMinutes {
  const parsed = Number(value);
  return (REVIEW_DELAY_MINUTES as readonly number[]).includes(parsed)
    ? (parsed as ReviewDelayMinutes)
    : DEFAULT_REVIEW_SETTINGS.delayMinutes;
}

export function reviewEmailSuppressed(env: {
  staging: boolean;
  preview: boolean;
  jobsEnabled: boolean;
}): boolean {
  return (env.staging || env.preview) && !env.jobsEnabled;
}

export function autoInviteDueAtMs(
  booking: ReviewBookingFacts,
  delayMinutes: number,
): number | null {
  const end = bookingEndUtcMs(booking.date, booking.end_time);
  if (end == null) return null;
  return end + delayMinutes * 60 * 1000;
}

export function isAutoInviteDue(input: {
  booking: ReviewBookingFacts;
  hasEmail: boolean;
  hasReview: boolean;
  autoEnabled: boolean;
  delayMinutes: number;
  now?: Date;
}): boolean {
  if (!input.autoEnabled || !input.hasEmail || input.hasReview) return false;
  const decision = canClientLeaveReview(input.booking, input.now);
  if (!decision.ok) return false;
  const due = autoInviteDueAtMs(input.booking, input.delayMinutes);
  if (due == null) return false;
  const now = (input.now ?? new Date()).getTime();
  if (now < due) return false;
  if (now - due > REVIEW_AUTO_LOOKBACK_MS) return false;
  return true;
}

export function emailCooldownActive(
  sentAt: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!sentAt) return false;
  const sent = new Date(sentAt).getTime();
  if (!Number.isFinite(sent)) return false;
  return now.getTime() - sent < REVIEW_EMAIL_COOLDOWN_MS;
}

export function whatsAppReviewMessage(input: {
  clientName: string;
  salonName: string;
  reviewUrl: string;
}): string {
  const first = input.clientName.trim().split(/\s+/).filter(Boolean)[0] || "Client";
  return `Salut, ${first}! Îți mulțumim că ai ales ${input.salonName}. Ne-ar ajuta foarte mult să ne spui cum a fost experiența ta. Poți lăsa o recenzie aici: ${input.reviewUrl}. Mulțumim!`;
}

export function whatsAppShareUrl(message: string, phone?: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  const normalized = digits.startsWith("0") ? `4${digits}` : digits;
  const text = encodeURIComponent(message);
  if (normalized.length >= 10) return `https://wa.me/${normalized}?text=${text}`;
  return `https://wa.me/?text=${text}`;
}

export function inviteConversionRate(
  sentCount: number,
  reviewedAfterInvite: number,
): number | null {
  if (!Number.isInteger(sentCount) || sentCount <= 0) return null;
  if (!Number.isInteger(reviewedAfterInvite) || reviewedAfterInvite < 0) return null;
  const reviewed = Math.min(reviewedAfterInvite, sentCount);
  return Math.round((reviewed / sentCount) * 1000) / 10;
}

export function ratingDistribution(
  ratings: number[],
): Record<1 | 2 | 3 | 4 | 5, number> {
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const rating of ratings) {
    if (rating === 1 || rating === 2 || rating === 3 || rating === 4 || rating === 5) {
      counts[rating] += 1;
    }
  }
  return counts;
}

export function countSince(isoDates: string[], now: Date, days: number): number {
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  return isoDates.filter((iso) => {
    const time = new Date(iso).getTime();
    return Number.isFinite(time) && time >= cutoff;
  }).length;
}
