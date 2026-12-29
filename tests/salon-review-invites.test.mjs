import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { sanitizeReviewComment } from "../lib/reviews/comment.ts";
import { publicReviewerName } from "../lib/reviews/displayName.ts";
import { canClientLeaveReview } from "../lib/reviews/eligibility.ts";
import {
  emailCooldownActive,
  inviteConversionRate,
  isAutoInviteDue,
  ratingDistribution,
  reviewEmailSuppressed,
  whatsAppReviewMessage,
  whatsAppShareUrl,
} from "../lib/reviews/invitePolicy.ts";
import { escapeHtml } from "../lib/reviews/reviewLinks.ts";
import { salonReviewRequestTemplate } from "../lib/email/templates/salon-review-request.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

const ended = {
  status: "confirmed",
  date: "2026-06-01",
  end_time: "12:00:00",
};

test("pending, no-show și linkul expirat nu sunt eligibile", () => {
  const now = new Date("2026-06-01T10:00:00.000Z");
  assert.match(
    canClientLeaveReview({ ...ended, status: "pending" }, now).message,
    /încheierea/,
  );
  assert.match(
    canClientLeaveReview(
      {
        status: "pending",
        date: "2026-06-01",
        end_time: "12:00:00",
        expires_at: "2026-06-01T08:00:00.000Z",
      },
      now,
    ).message,
    /confirmată/,
  );
  assert.match(
    canClientLeaveReview({ ...ended, status: "no_show" }, now).message,
    /nu s-a prezentat/,
  );
  assert.equal(
    canClientLeaveReview(
      { status: "completed", date: "2026-06-01", end_time: "12:00:00" },
      now,
    ).ok,
    true,
  );
  assert.match(
    canClientLeaveReview(
      { status: "confirmed", date: "2025-01-01", end_time: "12:00:00" },
      new Date("2026-06-01T10:00:00.000Z"),
    ).message,
    /expirat/,
  );
});

test("ora de vară din București nu deschide recenzia înainte de final", () => {
  const booking = {
    status: "confirmed",
    date: "2026-03-29",
    end_time: "04:30:00",
  };
  assert.equal(
    canClientLeaveReview(booking, new Date("2026-03-29T01:29:00.000Z")).ok,
    false,
  );
  assert.equal(
    canClientLeaveReview(booking, new Date("2026-03-29T01:30:00.000Z")).ok,
    true,
  );
});

test("solicitarea automată nu acoperă istoricul și respectă pauza", () => {
  const now = new Date("2026-06-02T12:00:00.000Z");
  assert.equal(
    isAutoInviteDue({
      booking: { status: "confirmed", date: "2026-06-02", end_time: "11:00:00" },
      hasEmail: true,
      hasReview: false,
      autoEnabled: true,
      delayMinutes: 30,
      now,
    }),
    true,
  );
  assert.equal(
    isAutoInviteDue({
      booking: { status: "confirmed", date: "2026-05-20", end_time: "11:00:00" },
      hasEmail: true,
      hasReview: false,
      autoEnabled: true,
      delayMinutes: 30,
      now,
    }),
    false,
  );
  assert.equal(
    isAutoInviteDue({
      booking: ended,
      hasEmail: true,
      hasReview: false,
      autoEnabled: false,
      delayMinutes: 30,
      now,
    }),
    false,
  );
  assert.equal(
    isAutoInviteDue({
      booking: { status: "no_show", date: "2026-06-02", end_time: "11:00:00" },
      hasEmail: true,
      hasReview: false,
      autoEnabled: true,
      delayMinutes: 30,
      now,
    }),
    false,
  );
  assert.equal(emailCooldownActive("2026-06-02T11:00:00.000Z", now), true);
  assert.equal(emailCooldownActive("2026-06-01T11:00:00.000Z", now), false);
});

test("numele public, conversia și șablonul nu inventează date", () => {
  assert.equal(publicReviewerName("Ana Popescu"), "Ana P.");
  assert.equal(publicReviewerName("Ana"), "Ana");
  assert.equal(inviteConversionRate(0, 0), null);
  assert.equal(inviteConversionRate(4, 1), 25);
  assert.deepEqual(ratingDistribution([5, 5, 1]), {
    1: 1,
    2: 0,
    3: 0,
    4: 0,
    5: 2,
  });
  assert.equal(sanitizeReviewComment("x".repeat(801)).ok, false);
  assert.equal(sanitizeReviewComment("<b>bun</b>").comment, "<b>bun</b>");
  const html = salonReviewRequestTemplate({
    clientName: "Ana<script>",
    salonName: "Soco & Co",
    reviewUrl: "https://frizeo.ro/review/abc",
  });
  assert.match(html, /Lasă o recenzie/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /Ana&lt;script&gt;/);
  assert.match(html, /Soco &amp; Co/);
  assert.equal(escapeHtml(`"'>`), "&quot;&#39;&gt;");
});

test("WhatsApp nu este marcat ca livrat în codul de solicitare", () => {
  const message = whatsAppReviewMessage({
    clientName: "Ana Pop",
    salonName: "Soco",
    reviewUrl: "https://frizeo.ro/review/token",
  });
  assert.match(message, /Salut, Ana!/);
  assert.match(whatsAppShareUrl(message, "0712345678"), /^https:\/\/wa\.me\/40712345678\?text=/);
  const route = read("app/api/reviews/invite/route.ts");
  assert.match(route, /markWhatsAppPrepared/);
  assert.doesNotMatch(route, /email_status:\s*"sent"/);
  assert.match(read("app/api/reviews/request/route.ts"), /PUBLIC_REVIEW_REQUEST_MESSAGE/);
  assert.doesNotMatch(read("lib/email/templates/client-confirmation.ts"), /reviewUrl/);
  assert.match(read("app/api/reviews/create/route.ts"), /findBookingByReviewCredential/);
  assert.match(read("app/api/cron/salon-review-invites/route.ts"), /processAutomaticReviewInvites/);
  assert.equal(reviewEmailSuppressed({ staging: true, preview: false, jobsEnabled: false }), true);
  assert.equal(reviewEmailSuppressed({ staging: false, preview: false, jobsEnabled: false }), false);
});

test("o recenzie no-show nu intră în media publică", async () => {
  const { summarizePublicReviews } = await import("../lib/reviews/eligibility.ts");
  const summary = summarizePublicReviews(
    [
      {
        id: "ok",
        tenantId: "salon-a",
        rating: 5,
        authorName: "Ana Popescu",
        comment: "Bine",
        createdAt: "2026-06-01T10:00:00.000Z",
        approved: true,
        bookingId: "b1",
        bookingStatus: "confirmed",
        barberName: null,
      },
      {
        id: "missed",
        tenantId: "salon-a",
        rating: 1,
        authorName: "Ion Ionescu",
        comment: "Nu",
        createdAt: "2026-06-02T10:00:00.000Z",
        approved: true,
        bookingId: "b2",
        bookingStatus: "no_show",
        barberName: null,
      },
    ],
    "salon-a",
    10,
  );
  assert.equal(summary.count, 1);
  assert.equal(summary.average, 5);
});
