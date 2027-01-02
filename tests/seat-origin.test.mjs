import test from "node:test";
import assert from "node:assert/strict";
import { isAllowedSeatBillingOrigin } from "../lib/billing/seatOrigin.ts";

test("seat changes accept the same staging, production, and local origins", () => {
  assert.equal(
    isAllowedSeatBillingOrigin(
      "https://staging.frizeo.ro",
      "https://staging.frizeo.ro/api/billing/seats",
    ),
    true,
  );
  assert.equal(
    isAllowedSeatBillingOrigin(
      "https://www.frizeo.ro",
      "https://www.frizeo.ro/api/billing/seats",
    ),
    true,
  );
  assert.equal(
    isAllowedSeatBillingOrigin(
      "http://localhost:3000",
      "http://127.0.0.1:3000/api/billing/seats",
    ),
    true,
  );
});

test("seat changes reject a foreign origin and a missing origin", () => {
  assert.equal(
    isAllowedSeatBillingOrigin(
      "https://evil.example",
      "https://www.frizeo.ro/api/billing/seats",
    ),
    false,
  );
  assert.equal(
    isAllowedSeatBillingOrigin(null, "https://www.frizeo.ro/api/billing/seats"),
    false,
  );
  assert.equal(
    isAllowedSeatBillingOrigin(
      "https://staging.frizeo.ro",
      "https://www.frizeo.ro/api/billing/seats",
    ),
    false,
  );
});
