import assert from "node:assert/strict";
import test from "node:test";

const { recoveryCallbackUrl } = await import("../lib/auth/recoveryRedirect.ts");

test("recovery codes that land on the site root continue to the reset form", () => {
  const next = recoveryCallbackUrl(
    "https://staging.example.test/?code=recovery-code",
    "recovery-code",
  );
  assert.equal(
    next,
    "https://staging.example.test/auth/callback?next=%2Freset-password&code=recovery-code",
  );
});

test("pages other than the site root keep their own query string", () => {
  assert.equal(
    recoveryCallbackUrl(
      "https://staging.example.test/login?code=recovery-code",
      "recovery-code",
    ),
    null,
  );
  assert.equal(
    recoveryCallbackUrl("https://staging.example.test/", null),
    null,
  );
});
