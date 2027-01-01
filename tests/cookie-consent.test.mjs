import assert from "node:assert/strict";
import test from "node:test";
import {
  parseConsentValue,
  serializeConsent,
} from "../lib/analytics/consent.ts";

test("legacy cookie choices stay readable after the split preferences", () => {
  assert.deepEqual(parseConsentValue("accepted"), { analytics: true, marketing: true });
  assert.deepEqual(parseConsentValue("essential"), { analytics: false, marketing: false });
  assert.deepEqual(parseConsentValue("custom:analytics"), { analytics: true, marketing: false });
  assert.deepEqual(parseConsentValue("custom:marketing"), { analytics: false, marketing: true });
  assert.equal(serializeConsent({ analytics: true, marketing: true }), "accepted");
  assert.equal(serializeConsent({ analytics: false, marketing: false }), "essential");
  assert.equal(serializeConsent({ analytics: true, marketing: false }), "custom:analytics");
  assert.equal(serializeConsent({ analytics: false, marketing: true }), "custom:marketing");
});
