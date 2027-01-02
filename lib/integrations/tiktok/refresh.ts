export const REFRESH_SKEW_MS = 60_000;
export const REFRESH_LEASE_MS = 20_000;

export type RefreshRow = {
  found: boolean;
  status: "connected" | "needs_reconnect" | "error" | "not_connected" | "setup_required";
  tokenExpiresAt: number | null;
  leaseId: string | null;
  leaseUntil: number | null;
  ambiguous: boolean;
  ciphertext: string | null;
  nonce: string | null;
};

export type RefreshClaim =
  | { outcome: "fresh" | "leased"; ciphertext: string; nonce: string; row: RefreshRow }
  | { outcome: "busy" | "ambiguous" | "needs_reconnect" | "missing"; row: RefreshRow };

export function claimRefresh(row: RefreshRow, leaseId: string, now: number): RefreshClaim {
  if (!row.found || row.status === "not_connected" || row.status === "setup_required" || row.status === "error") {
    return { outcome: "missing", row };
  }
  if (row.status === "needs_reconnect") return { outcome: "needs_reconnect", row };
  if (row.ambiguous) return { outcome: "ambiguous", row };
  const leaseActive = Boolean(row.leaseId && row.leaseUntil !== null && row.leaseUntil > now);
  if (leaseActive && row.leaseId !== leaseId) return { outcome: "busy", row };
  const usable = Boolean(
    row.ciphertext
    && row.nonce
    && row.tokenExpiresAt !== null
    && row.tokenExpiresAt > now + REFRESH_SKEW_MS,
  );
  if (usable && !leaseActive && row.ciphertext && row.nonce) {
    return { outcome: "fresh", ciphertext: row.ciphertext, nonce: row.nonce, row };
  }
  if (!row.ciphertext || !row.nonce) return { outcome: "needs_reconnect", row };
  const next: RefreshRow = {
    ...row,
    leaseId,
    leaseUntil: now + REFRESH_LEASE_MS,
  };
  return { outcome: "leased", ciphertext: row.ciphertext, nonce: row.nonce, row: next };
}

export function commitRefresh(
  row: RefreshRow,
  leaseId: string,
  expectedCiphertext: string,
  now: number,
): "saved" | "stale" | "conflict" {
  if (row.leaseId !== leaseId || row.leaseUntil === null || row.leaseUntil <= now) return "stale";
  if (row.ciphertext !== expectedCiphertext) return "conflict";
  return "saved";
}

export function abortRefresh(
  row: RefreshRow,
  leaseId: string,
  reason: "ambiguous" | "needs_reconnect" | "invalid",
): { outcome: "cleared"; row: RefreshRow } | { outcome: "stale"; row: RefreshRow } {
  if (row.leaseId !== leaseId) return { outcome: "stale", row };
  if (reason === "invalid") {
    return {
      outcome: "cleared",
      row: { ...row, leaseId: null, leaseUntil: null },
    };
  }
  if (reason === "needs_reconnect") {
    return {
      outcome: "cleared",
      row: {
        ...row,
        status: "needs_reconnect",
        leaseId: null,
        leaseUntil: null,
      },
    };
  }
  return {
    outcome: "cleared",
    row: {
      ...row,
      ambiguous: true,
      leaseId: null,
      leaseUntil: null,
      tokenExpiresAt: row.tokenExpiresAt,
    },
  };
}

export type RefreshHttpResult =
  | {
      ok: true;
      accessToken: string;
      refreshToken: string;
      expiresIn: number;
      refreshExpiresIn: number | null;
    }
  | { ok: false; reason: "invalid_grant" | "rejected" | "ambiguous" };

export async function ensureTikTokAccess(input: {
  leaseId: string;
  now: number;
  claim: () => Promise<RefreshClaim> | RefreshClaim;
  decrypt: (ciphertext: string, nonce: string) => string | null;
  readToken: (serialized: string) => { accessToken: string; refreshToken: string } | null;
  refresh: (refreshToken: string) => Promise<RefreshHttpResult>;
  encrypt: (plaintext: string) => { ciphertext: string; nonce: string } | null;
  commit: (patch: {
    expectedCiphertext: string;
    ciphertext: string;
    nonce: string;
    tokenExpiresAt: string;
  }) => Promise<"saved" | "stale" | "conflict">;
  abort: (reason: "ambiguous" | "needs_reconnect" | "invalid") => Promise<"cleared" | "stale">;
  encode: (token: {
    accessToken: string;
    refreshToken: string;
    obtainedAt: string;
    refreshExpiresIn: number | null;
  }) => string;
}): Promise<
  | { ok: true; accessToken: string }
  | { ok: false; reason: "busy" | "ambiguous" | "needs_reconnect" | "missing" }
> {
  const claimed = await input.claim();
  if (claimed.outcome === "fresh") {
    const serialized = input.decrypt(claimed.ciphertext, claimed.nonce);
    const token = serialized ? input.readToken(serialized) : null;
    return token ? { ok: true, accessToken: token.accessToken } : { ok: false, reason: "needs_reconnect" };
  }
  if (claimed.outcome !== "leased") return { ok: false, reason: claimed.outcome };
  const serialized = input.decrypt(claimed.ciphertext, claimed.nonce);
  const current = serialized ? input.readToken(serialized) : null;
  if (!current) {
    await input.abort("invalid");
    return { ok: false, reason: "needs_reconnect" };
  }
  const refreshed = await input.refresh(current.refreshToken);
  if (!refreshed.ok) {
    await input.abort(refreshed.reason === "ambiguous" ? "ambiguous" : "needs_reconnect");
    return {
      ok: false,
      reason: refreshed.reason === "ambiguous" ? "ambiguous" : "needs_reconnect",
    };
  }
  const encrypted = input.encrypt(input.encode({
    accessToken: refreshed.accessToken,
    refreshToken: refreshed.refreshToken,
    obtainedAt: new Date(input.now).toISOString(),
    refreshExpiresIn: refreshed.refreshExpiresIn,
  }));
  if (!encrypted) {
    await input.abort("ambiguous");
    return { ok: false, reason: "ambiguous" };
  }
  const saved = await input.commit({
    expectedCiphertext: claimed.ciphertext,
    ciphertext: encrypted.ciphertext,
    nonce: encrypted.nonce,
    tokenExpiresAt: new Date(input.now + refreshed.expiresIn * 1000).toISOString(),
  });
  if (saved === "conflict") {
    await input.abort("ambiguous");
    return { ok: false, reason: "ambiguous" };
  }
  if (saved !== "saved") return { ok: false, reason: "ambiguous" };
  return { ok: true, accessToken: refreshed.accessToken };
}
