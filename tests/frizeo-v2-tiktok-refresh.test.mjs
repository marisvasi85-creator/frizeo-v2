import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { refreshTikTokToken } from "../lib/integrations/tiktok/api.ts";
import {
  REFRESH_LEASE_MS,
  abortRefresh,
  claimRefresh,
  commitRefresh,
  ensureTikTokAccess,
} from "../lib/integrations/tiktok/refresh.ts";

const now = 1_700_000_000_000;
const secret = "refresh-token-must-not-be-logged";

function row(overrides = {}) {
  return {
    found: true,
    status: "connected",
    tokenExpiresAt: now + 10_000,
    leaseId: null,
    leaseUntil: null,
    ambiguous: false,
    ciphertext: "cipher-1",
    nonce: "nonce-1",
    ...overrides,
  };
}

function memory(initial) {
  let current = initial;
  return {
    read: () => current,
    claim(leaseId, at) {
      const result = claimRefresh(current, leaseId, at);
      current = result.row;
      return result;
    },
    commit(leaseId, expected, at, nextCiphertext) {
      const outcome = commitRefresh(current, leaseId, expected, at);
      if (outcome === "saved") {
        current = {
          ...current,
          ciphertext: nextCiphertext,
          leaseId: null,
          leaseUntil: null,
          ambiguous: false,
          tokenExpiresAt: at + 3_600_000,
        };
      }
      return outcome;
    },
    abort(leaseId, reason) {
      const result = abortRefresh(current, leaseId, reason);
      current = result.row;
      return result.outcome;
    },
  };
}

function tokenJson(accessToken, refreshToken) {
  return JSON.stringify({ access_token: accessToken, refresh_token: refreshToken });
}

test("two concurrent refreshes make one TikTok call", async () => {
  const mem = memory(row());
  let calls = 0;
  const run = (leaseId) => ensureTikTokAccess({
    leaseId,
    now,
    claim: () => mem.claim(leaseId, now),
    decrypt: () => tokenJson("old-access", secret),
    readToken: (value) => {
      const parsed = JSON.parse(value);
      return { accessToken: parsed.access_token, refreshToken: parsed.refresh_token };
    },
    refresh: async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 15));
      return {
        ok: true,
        accessToken: "new-access",
        refreshToken: "new-refresh",
        expiresIn: 3600,
        refreshExpiresIn: 86400,
      };
    },
    encrypt: () => ({ ciphertext: "cipher-2", nonce: "nonce-2" }),
    encode: (token) => tokenJson(token.accessToken, token.refreshToken),
    commit: async () => mem.commit(leaseId, "cipher-1", now + 10, "cipher-2"),
    abort: async (reason) => mem.abort(leaseId, reason),
  });
  const [first, second] = await Promise.all([run("lease-a"), run("lease-b")]);
  const outcomes = [first, second].map((item) => item.ok ? "saved" : item.reason).sort();
  assert.deepEqual(outcomes, ["busy", "saved"]);
  assert.equal(calls, 1);
  assert.equal(mem.read().ciphertext, "cipher-2");
  assert.equal(mem.read().leaseId, null);
});

test("a lost refresh response is not retried and leaves the stored token unchanged", async () => {
  const mem = memory(row());
  let calls = 0;
  const refresh = async () => {
    calls += 1;
    return { ok: false, reason: "ambiguous" };
  };
  const first = await ensureTikTokAccess({
    leaseId: "lease-a",
    now,
    claim: () => mem.claim("lease-a", now),
    decrypt: () => tokenJson("old-access", secret),
    readToken: (value) => {
      const parsed = JSON.parse(value);
      return { accessToken: parsed.access_token, refreshToken: parsed.refresh_token };
    },
    refresh,
    encrypt: () => ({ ciphertext: "cipher-2", nonce: "nonce-2" }),
    encode: (token) => tokenJson(token.accessToken, token.refreshToken),
    commit: async () => mem.commit("lease-a", "cipher-1", now + 10, "cipher-2"),
    abort: async (reason) => mem.abort("lease-a", reason),
  });
  assert.equal(first.ok, false);
  assert.equal(first.reason, "ambiguous");
  assert.equal(mem.read().ciphertext, "cipher-1");
  assert.equal(mem.read().ambiguous, true);
  const second = await ensureTikTokAccess({
    leaseId: "lease-b",
    now: now + REFRESH_LEASE_MS + 1,
    claim: () => mem.claim("lease-b", now + REFRESH_LEASE_MS + 1),
    decrypt: () => tokenJson("old-access", secret),
    readToken: () => ({ accessToken: "old-access", refreshToken: secret }),
    refresh,
    encrypt: () => null,
    encode: () => "",
    commit: async () => "saved",
    abort: async () => "cleared",
  });
  assert.equal(second.reason, "ambiguous");
  assert.equal(calls, 1);
});

test("a late commit does not overwrite a newer token", () => {
  const leased = claimRefresh(row(), "lease-a", now);
  assert.equal(leased.outcome, "leased");
  const stolen = { ...leased.row, leaseId: "lease-b", ciphertext: "cipher-2" };
  assert.equal(commitRefresh(stolen, "lease-a", "cipher-1", now + 10), "stale");
  const conflict = { ...leased.row, ciphertext: "cipher-2" };
  assert.equal(commitRefresh(conflict, "lease-a", "cipher-1", now + 10), "conflict");
  assert.equal(commitRefresh(leased.row, "lease-a", "cipher-1", now + REFRESH_LEASE_MS + 1), "stale");
});

test("a fresh access token does not refresh, and another tenant has its own lease", () => {
  const fresh = claimRefresh(row({ tokenExpiresAt: now + 120_000 }), "lease-a", now);
  assert.equal(fresh.outcome, "fresh");
  assert.equal(fresh.row.leaseId, null);
  const tenantA = memory(row());
  const tenantB = memory(row({ ciphertext: "cipher-b" }));
  assert.equal(tenantA.claim("lease-a", now).outcome, "leased");
  assert.equal(tenantB.claim("lease-b", now).outcome, "leased");
  assert.equal(tenantA.read().ciphertext, "cipher-1");
  assert.equal(tenantB.read().ciphertext, "cipher-b");
});

test("refresh HTTP redacts the token and does not repeat an invalid grant", async () => {
  const logs = [];
  const original = console.error;
  console.error = (line) => logs.push(String(line));
  let calls = 0;
  try {
    const http = async () => {
      calls += 1;
      return { status: 400, body: { error: "invalid_grant", error_description: secret } };
    };
    const first = await refreshTikTokToken({
      http,
      config: {
        clientKey: "key",
        clientSecret: "client-secret",
        redirectUri: "https://staging.frizeo.ro/api/integrations/tiktok/callback",
        scope: "user.info.basic",
      },
      refreshToken: secret,
    });
    assert.equal(first.reason, "invalid_grant");
    assert.equal(calls, 1);
    assert.equal(logs.some((line) => line.includes(secret) || line.includes("client-secret")), false);
  } finally {
    console.error = original;
  }
});

test("the refresh migration uses a lease and compare-and-swap, not an advisory lock around TikTok", () => {
  const sql = readFileSync("supabase/migrations/20261130123000_frizeo_v2_tiktok_refresh_lease.sql", "utf8");
  const claim = sql.slice(sql.indexOf("function public.tiktok_claim_refresh_lease"), sql.indexOf("function public.tiktok_commit_refresh"));
  const commit = sql.slice(sql.indexOf("function public.tiktok_commit_refresh"), sql.indexOf("function public.tiktok_abort_refresh"));
  const abort = sql.slice(sql.indexOf("function public.tiktok_abort_refresh"), sql.indexOf("function public.tiktok_upsert_connection"));
  assert.match(claim, /for update/);
  assert.doesNotMatch(claim, /pg_advisory/);
  assert.match(commit, /v_current is distinct from p_expected_ciphertext/);
  assert.match(commit, /decode\(p_ciphertext, 'base64'\)/);
  assert.match(abort, /refresh_ambiguous_at/);
  assert.doesNotMatch(abort, /ciphertext =/);
  assert.match(sql, /refresh_lease_id = null/);
  assert.match(sql, /p_status = 'published'/);
  assert.equal(sql.includes("security definer"), false);
  assert.equal((sql.match(/security invoker/g) || []).length, 5);
  assert.match(sql, /grant execute on function public.tiktok_claim_refresh_lease/);
  assert.match(sql, /direct_post_inactive/);
});
