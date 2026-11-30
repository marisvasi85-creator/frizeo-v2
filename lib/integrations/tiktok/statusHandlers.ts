import { NextResponse } from "next/server";
import { hostnameFromRequest, isProduction, isStagingHostname } from "@/lib/app/environment";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { canAdministerIntegrations } from "@/lib/integrations/permissions";
import { assertTikTokConfig } from "@/lib/integrations/tiktok/config";
import { createTikTokHttp } from "@/lib/integrations/tiktok/api";
import {
  decideTikTokStatusAccess,
  performKnownTikTokStatusCheck,
  requestedKnownPublishId,
  type KnownStatusResult,
} from "@/lib/integrations/tiktok/statusCheck";
import {
  currentStagingTikTokOwnerAccess,
  readTikTokTenantCapability,
} from "@/lib/integrations/tiktok/tenantAccess";
import {
  openTikTokDraftAccessToken,
  readTikTokDraftConnection,
  readTikTokStatusJob,
  reconcileTikTokDraftStatus,
} from "@/lib/integrations/tiktok/store";

function statusCode(result: KnownStatusResult): number {
  if (result.error === "not_configured") return 404;
  if (result.error === "unauthenticated") return 401;
  if (result.error === "unknown_publish_id") return 400;
  if (result.error === "network") return 502;
  if (result.error) return 403;
  return 200;
}

export async function readKnownTikTokDraftStatus(request: Request) {
  if (isProduction() || !isStagingHostname(hostnameFromRequest(request))) {
    return NextResponse.json({ error: "not_configured", externalCall: false }, { status: 404 });
  }
  const session = await getAdminSession();
  const tenantId = session?.tenantId ?? null;
  const secret = tenantId && canAdministerIntegrations(session?.role)
    ? await readTikTokDraftConnection(tenantId)
    : null;
  const capabilityEnabled = tenantId ? await readTikTokTenantCapability(tenantId) : false;
  const access = decideTikTokStatusAccess({
    production: false,
    stagingHost: true,
    authenticated: Boolean(session?.user && tenantId),
    role: session?.role ?? null,
    tenantId,
    userId: session?.user.id ?? null,
    connectedBy: secret && secret.ok ? secret.connectedBy : null,
    configured: assertTikTokConfig(process.env, { production: false }).ok,
    gateEnabled: currentStagingTikTokOwnerAccess(),
    capabilityEnabled,
  });
  if (!access.ok || !tenantId) {
    return NextResponse.json(
      { error: access.ok ? "unauthenticated" : access.error, externalCall: false },
      { status: access.ok ? 401 : access.status },
    );
  }
  const body = await request.json().catch(() => null);
  const publishId = requestedKnownPublishId(body);
  const job = publishId ? await readTikTokStatusJob(tenantId, publishId) : null;
  const result = await performKnownTikTokStatusCheck({
    access,
    tenantId,
    publishId,
    http: createTikTokHttp(),
    readJob: async () => job,
    readScopes: () => secret?.ok ? secret.scopes : null,
    loadToken: async () => {
      if (!secret?.ok) return null;
      return openTikTokDraftAccessToken(secret.ciphertext, secret.nonce);
    },
    recordStatus: (record) => {
      if (!job || !publishId) return Promise.resolve(false);
      return reconcileTikTokDraftStatus({
        tenantId,
        jobId: job.id,
        publishId,
        status: record.status,
        safeError: record.safeError,
      });
    },
  });
  const payload: KnownStatusResult = {
    externalCall: result.externalCall,
    ...(result.error ? { error: result.error } : {}),
    ...(result.httpStatus !== undefined ? { httpStatus: result.httpStatus } : {}),
    ...(result.tikTokCode !== undefined ? { tikTokCode: result.tikTokCode } : {}),
    ...(result.status !== undefined ? { status: result.status } : {}),
    ...(result.failReason !== undefined ? { failReason: result.failReason } : {}),
    ...(result.tikTokMessage ? { tikTokMessage: result.tikTokMessage } : {}),
    ...(result.saved !== undefined ? { saved: result.saved } : {}),
  };
  return NextResponse.json(payload, { status: statusCode(result) });
}
