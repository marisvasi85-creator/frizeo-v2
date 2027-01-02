import assert from "node:assert/strict";
import test from "node:test";

const {
  approvedStagingEmails,
  normalizeStagingPhone,
  stagingDeliveryRestricted,
  stagingEmailAllowed,
  stagingPhoneAllowed,
} = await import("../lib/notifications/stagingRecipientGuard.ts");

const ENV_KEYS = [
  "VERCEL_ENV",
  "VERCEL_GIT_COMMIT_REF",
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "FRIZEO_STAGING_QA_EMAILS",
  "FRIZEO_3_STAGING_REVIEW_EMAILS",
  "FRIZEO_STAGING_QA_PHONES",
];

function withEnv(values, run) {
  const previous = new Map(ENV_KEYS.map((key) => [key, process.env[key]]));
  for (const key of ENV_KEYS) {
    if (values[key] === undefined) delete process.env[key];
    else process.env[key] = values[key];
  }
  try {
    run();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("local development delivery is not restricted by the staging allowlist", () => {
  withEnv(
    {
      VERCEL_ENV: undefined,
      VERCEL_GIT_COMMIT_REF: undefined,
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      FRIZEO_STAGING_QA_EMAILS: undefined,
      FRIZEO_STAGING_QA_PHONES: undefined,
    },
    () => {
      const previousNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = "development";
      try {
        assert.equal(stagingDeliveryRestricted(), false);
        assert.equal(stagingEmailAllowed("client@example.com"), true);
        assert.equal(stagingPhoneAllowed("0722000000"), true);
      } finally {
        if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = previousNodeEnv;
      }
    },
  );
});

test("production delivery is not restricted by the staging allowlist", () => {
  withEnv(
    {
      VERCEL_ENV: "production",
      VERCEL_GIT_COMMIT_REF: "main",
      NEXT_PUBLIC_APP_URL: "https://www.frizeo.ro",
      NEXT_PUBLIC_SUPABASE_URL: "https://shsompeyazrvswnjmlmw.supabase.co",
      FRIZEO_STAGING_QA_EMAILS: undefined,
      FRIZEO_STAGING_QA_PHONES: undefined,
    },
    () => {
      assert.equal(stagingDeliveryRestricted(), false);
      assert.equal(stagingEmailAllowed("client@example.com"), true);
      assert.equal(stagingPhoneAllowed("0722000000"), true);
    },
  );
});

test("staging blocks every recipient when the QA allowlist is missing", () => {
  withEnv(
    {
      VERCEL_ENV: "preview",
      VERCEL_GIT_COMMIT_REF: "staging",
      NEXT_PUBLIC_APP_URL: "https://staging.frizeo.ro",
      NEXT_PUBLIC_SUPABASE_URL: "https://fanxxytfuhnakfdzwssd.supabase.co",
      FRIZEO_STAGING_QA_EMAILS: undefined,
      FRIZEO_3_STAGING_REVIEW_EMAILS: undefined,
      FRIZEO_STAGING_QA_PHONES: undefined,
    },
    () => {
      assert.equal(stagingDeliveryRestricted(), true);
      assert.equal(stagingEmailAllowed("qa@example.com"), false);
      assert.equal(stagingPhoneAllowed("0700000199"), false);
    },
  );
});

test("preview and staging stay restricted when pointed at production Supabase", () => {
  withEnv(
    {
      VERCEL_ENV: "preview",
      VERCEL_GIT_COMMIT_REF: "cursor/staging-notification-safety-3b88",
      NEXT_PUBLIC_APP_URL: "https://frizeo-vercel-git-cursor-staging.vercel.app",
      NEXT_PUBLIC_SUPABASE_URL: "https://shsompeyazrvswnjmlmw.supabase.co",
      FRIZEO_STAGING_QA_EMAILS: "qa.owner@example.com",
      FRIZEO_3_STAGING_REVIEW_EMAILS: undefined,
      FRIZEO_STAGING_QA_PHONES: undefined,
    },
    () => {
      assert.equal(stagingDeliveryRestricted(), true);
      assert.equal(stagingEmailAllowed("qa.owner@example.com"), true);
      assert.equal(stagingEmailAllowed("client@example.com"), false);
    },
  );

  withEnv(
    {
      VERCEL_ENV: "production",
      VERCEL_GIT_COMMIT_REF: "staging",
      NEXT_PUBLIC_APP_URL: "https://staging.frizeo.ro",
      NEXT_PUBLIC_SUPABASE_URL: "https://shsompeyazrvswnjmlmw.supabase.co",
      FRIZEO_STAGING_QA_EMAILS: undefined,
      FRIZEO_3_STAGING_REVIEW_EMAILS: undefined,
      FRIZEO_STAGING_QA_PHONES: undefined,
    },
    () => {
      assert.equal(stagingDeliveryRestricted(), true);
      assert.equal(stagingEmailAllowed("client@example.com"), false);
    },
  );
});

test("staging sends only to approved QA emails and phones", () => {
  withEnv(
    {
      VERCEL_ENV: "preview",
      VERCEL_GIT_COMMIT_REF: "staging",
      NEXT_PUBLIC_APP_URL: "https://staging.frizeo.ro",
      NEXT_PUBLIC_SUPABASE_URL: "https://fanxxytfuhnakfdzwssd.supabase.co",
      FRIZEO_STAGING_QA_EMAILS: "qa.owner@example.com",
      FRIZEO_3_STAGING_REVIEW_EMAILS: "qa.review@example.com",
      FRIZEO_STAGING_QA_PHONES: "0700000199",
    },
    () => {
      assert.deepEqual(approvedStagingEmails(), [
        "qa.owner@example.com",
        "qa.review@example.com",
      ]);
      assert.equal(stagingEmailAllowed("QA.Owner@example.com"), true);
      assert.equal(stagingEmailAllowed("qa.review@example.com"), true);
      assert.equal(stagingEmailAllowed("client@example.invalid"), false);
      assert.equal(normalizeStagingPhone("0700 000 199"), "40700000199");
      assert.equal(stagingPhoneAllowed("0700000199"), true);
      assert.equal(stagingPhoneAllowed("0722000000"), false);
    },
  );
});
