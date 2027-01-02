import { isProduction, isStaging } from "@/lib/app/environment";
import {
  resolveCapabilities,
  stagingTikTokOwnerAccessEnabled,
} from "@/lib/integrations/capabilities";
import { supabaseAdmin } from "@/lib/supabase/admin";

export function currentStagingTikTokOwnerAccess(): boolean {
  return stagingTikTokOwnerAccessEnabled(process.env, {
    production: isProduction(),
    staging: isStaging(),
  });
}

/**
 * TikTok draft access for this tenant only. A database error stays off.
 * The kill switch stays off even when a row is enabled=true.
 * A successful empty result uses the Staging default. An explicit
 * enabled=false row stays off.
 */
export async function readTikTokTenantCapability(tenantId: string): Promise<boolean> {
  if (!currentStagingTikTokOwnerAccess()) return false;
  const { data, error } = await supabaseAdmin
    .from("tenant_capabilities")
    .select("capability, enabled")
    .eq("tenant_id", tenantId)
    .eq("capability", "marketing.publish.tiktok");
  if (error || !data) return false;
  return resolveCapabilities(data, { stagingTikTokOwnerAccess: true })[
    "marketing.publish.tiktok"
  ];
}
