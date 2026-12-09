import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeReviewEmail,
  normalizeReviewPhone,
  reviewSubjectKey,
} from "../lib/reviews/clientKey.ts";
import {
  REVIEW_PROACTIVE_LIMIT,
  decideReviewRequest,
  reviewPauseUntil,
} from "../lib/reviews/reviewPolicy.ts";

const now = new Date("2026-12-09T16:00:00.000Z");

test("emailul și telefonul se normalizează, numele nu intră în cheie", () => {
  assert.equal(normalizeReviewEmail("  Ana@Salon.ro "), "ana@salon.ro");
  assert.equal(normalizeReviewEmail("fara-arond"), null);
  assert.equal(normalizeReviewPhone("0745 123 456"), "40745123456");
  assert.equal(normalizeReviewPhone("+40 745 123 456"), "40745123456");
  assert.equal(normalizeReviewPhone("0040745123456"), "40745123456");
  assert.equal(normalizeReviewPhone("745123456"), "40745123456");
  assert.equal(normalizeReviewPhone("123"), null);
  assert.equal(
    reviewSubjectKey({ email: "Ana@Salon.ro", phone: "0745123456" }),
    "email:ana@salon.ro",
  );
  assert.equal(
    reviewSubjectKey({ phone: "0745123456", emailsOnPhone: [] }),
    "phone:40745123456",
  );
  assert.equal(
    reviewSubjectKey({
      phone: "0745123456",
      emailsOnPhone: ["a@salon.ro", "b@salon.ro"],
    }),
    null,
  );
  assert.equal(
    reviewSubjectKey({ phone: "0745123456", emailsOnPhone: ["a@salon.ro"] }),
    null,
  );
  assert.equal(
    reviewSubjectKey({
      phone: "0745123456",
      emailsOnPhone: [],
      namesOnPhone: ["Ana Pop", "Ana  Pop"],
    }),
    "phone:40745123456",
  );
  assert.equal(
    reviewSubjectKey({
      phone: "0745123456",
      emailsOnPhone: [],
      namesOnPhone: ["Ana Pop", "Mihai Ionescu"],
    }),
    null,
  );
});

test("o recenzie activă oprește solicitările și permite actualizarea publică", () => {
  const review = { id: "rev-1", approved: false };
  assert.equal(
    decideReviewRequest({
      channel: "auto",
      activeReview: review,
      proactiveCount: 0,
      optedOut: false,
      sameAsk: false,
      now,
    }).action,
    "suppress",
  );
  const update = decideReviewRequest({
    channel: "public",
    activeReview: review,
    proactiveCount: 3,
    optedOut: true,
    pausedUntil: reviewPauseUntil(now),
    sameAsk: false,
    now,
  });
  assert.equal(update.action, "update");
  if (update.action === "update") assert.equal(update.published, false);
});

test("pauza, opt-out și limita de 3 nu blochează butonul public", () => {
  assert.equal(
    decideReviewRequest({
      channel: "public",
      activeReview: null,
      proactiveCount: REVIEW_PROACTIVE_LIMIT,
      optedOut: true,
      pausedUntil: reviewPauseUntil(now),
      sameAsk: false,
      now,
    }).action,
    "create",
  );
  assert.equal(
    decideReviewRequest({
      channel: "manual",
      activeReview: null,
      proactiveCount: 1,
      pausedUntil: new Date(now.getTime() + 1000).toISOString(),
      optedOut: false,
      sameAsk: false,
      now,
    }).reason,
    "paused",
  );
  assert.equal(
    decideReviewRequest({
      channel: "confirmation",
      activeReview: null,
      proactiveCount: 0,
      optedOut: true,
      sameAsk: false,
      now,
    }).reason,
    "opted_out",
  );
  assert.equal(
    decideReviewRequest({
      channel: "auto",
      activeReview: null,
      proactiveCount: 3,
      optedOut: false,
      sameAsk: false,
      now,
    }).reason,
    "limit",
  );
  assert.equal(
    decideReviewRequest({
      channel: "auto",
      activeReview: null,
      proactiveCount: 3,
      optedOut: false,
      sameAsk: true,
      now,
    }).action,
    "create",
  );
});
