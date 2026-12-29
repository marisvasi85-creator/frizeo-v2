import type { ReviewChannel } from "@/lib/reviews/reviewPolicyTypes";

export const REVIEW_PAUSE_MS = 30 * 24 * 60 * 60 * 1000;
export const REVIEW_PROACTIVE_LIMIT = 3;

export type { ReviewChannel };

export type ActiveSalonReview = {
  id: string;
  approved: boolean;
};

export type ReviewRequestDecision =
  | { action: "create" }
  | { action: "update"; reviewId: string; published: boolean }
  | {
      action: "suppress";
      reason: "already_reviewed" | "opted_out" | "paused" | "limit";
    };

const PROACTIVE = new Set<ReviewChannel>(["auto", "manual", "confirmation"]);

export function isProactiveReviewChannel(channel: ReviewChannel): boolean {
  return PROACTIVE.has(channel);
}

export function reviewPauseUntil(now: Date = new Date()): string {
  return new Date(now.getTime() + REVIEW_PAUSE_MS).toISOString();
}

export function proactiveReviewMessage(
  reason: "already_reviewed" | "opted_out" | "paused" | "limit",
): string {
  if (reason === "already_reviewed") {
    return "Acest client a lăsat deja o recenzie pentru salon. Nu mai trimitem solicitări.";
  }
  if (reason === "opted_out") {
    return "Clientul a oprit solicitările de recenzii pentru acest salon.";
  }
  if (reason === "limit") {
    return "Pentru acest client au fost trimise deja 3 solicitări.";
  }
  return "Ultima solicitare este încă în pauză. Următoarea poate pleca după 30 de zile.";
}

/**
 * One active review per confirmed subject. A hidden or unapproved review still
 * counts. The public button may update it. Proactive asks stop.
 * Pause, opt-out and the limit of 3 apply only to proactive channels.
 * The same booking and channel can be shown again without counting twice.
 */
export function decideReviewRequest(input: {
  channel: ReviewChannel;
  activeReview: ActiveSalonReview | null;
  proactiveCount: number;
  pausedUntil?: string | null;
  optedOut: boolean;
  sameAsk: boolean;
  now?: Date;
}): ReviewRequestDecision {
  if (input.activeReview) {
    if (input.channel === "public") {
      return {
        action: "update",
        reviewId: input.activeReview.id,
        published: input.activeReview.approved,
      };
    }
    return { action: "suppress", reason: "already_reviewed" };
  }

  if (input.channel === "public") return { action: "create" };
  if (input.optedOut) return { action: "suppress", reason: "opted_out" };
  if (input.sameAsk) return { action: "create" };

  const now = input.now ?? new Date();
  const paused = input.pausedUntil ? new Date(input.pausedUntil).getTime() : NaN;
  if (Number.isFinite(paused) && paused > now.getTime()) {
    return { action: "suppress", reason: "paused" };
  }
  if (input.proactiveCount >= REVIEW_PROACTIVE_LIMIT) {
    return { action: "suppress", reason: "limit" };
  }
  return { action: "create" };
}
