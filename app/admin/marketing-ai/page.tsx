import { redirect } from "next/navigation";
import { isProduction, isStaging } from "@/lib/app/environment";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { tikTokDraftReviewAvailable } from "@/lib/integrations/tiktok/draftReview";
import {
  currentStagingTikTokOwnerAccess,
  readTikTokTenantCapability,
} from "@/lib/integrations/tiktok/tenantAccess";
import { sessionActsAsBarber } from "../components/adminNav";
import { getMarketingAIStatus } from "@/lib/marketing-ai/generate";
import { listMarketingAIHistory } from "@/lib/marketing-ai/history";
import { getMarketingAIUsageStatus } from "@/lib/marketing-ai/usage";
import { supabaseAdmin } from "@/lib/supabase/admin";
import MarketingAIClient from "./MarketingAIClient";
import type { SocialLinks } from "@/lib/social/normalizeSocialUrl";
import AdminCard from "../components/AdminCard";
import AdminButton from "../components/AdminButton";
import { getPremiumAccess, premiumDenialMessage } from "@/lib/billing/premium";
import PremiumLocked from "../components/PremiumLocked";

export default async function MarketingAIPage() {
  const session = await getAdminSession();
  if (!session?.barber) redirect("/login");

  const barber = session.barber;
  const entitlement = await getPremiumAccess(barber.tenant_id, "marketing_ai");
  if (!entitlement.allowed) return <PremiumLocked message={premiumDenialMessage("marketing_ai", "premium_required")} />;
  const role = session.role;
  const actsAsBarber = sessionActsAsBarber(session);
  const historyBarberId = role === "barber" ? barber.id : undefined;

  const [barbersRes, usage, initialHistory] = await Promise.all([
    supabaseAdmin
      .from("barbers")
      .select("id, display_name, instagram_url, facebook_url, tiktok_url")
      .eq("tenant_id", barber.tenant_id)
      .eq("active", true)
      .order("display_name"),
    getMarketingAIUsageStatus(barber.tenant_id),
    listMarketingAIHistory({
      tenantId: barber.tenant_id,
      barberId: historyBarberId,
      limit: 20,
    }),
  ]);

  const activeBarbers = barbersRes.data || [];
  const barberOptions = activeBarbers.map((item) => ({
    id: item.id,
    name: item.display_name || "Frizer",
  }));

  // Admin-only owner: default to first active barber, never the inactive self.
  const defaultBarberId =
    role === "barber" || actsAsBarber
      ? barber.id
      : (barberOptions[0]?.id ?? "");

  const defaultBarberRow =
    activeBarbers.find((b) => b.id === defaultBarberId) ?? null;

  const { data: servicesData } = defaultBarberId
    ? await supabaseAdmin
        .from("barber_services")
        .select("id, display_name, name, duration")
        .eq("barber_id", defaultBarberId)
        .eq("active", true)
        .is("deleted_at", null)
        .order("sort_order", { ascending: true })
    : { data: [] as { id: string; display_name: string | null; name: string; duration: number }[] };

  const serviceOptions = (servicesData || []).map((service) => ({
    id: service.id,
    name: service.display_name || service.name,
    duration: service.duration,
  }));

  const { data: tikTokConnection } = await supabaseAdmin
    .from("marketing_connections")
    .select("status, scopes, connected_by")
    .eq("tenant_id", barber.tenant_id)
    .eq("provider", "tiktok")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const tikTokScopes = Array.isArray(tikTokConnection?.scopes)
    ? tikTokConnection.scopes.filter((scope): scope is string => typeof scope === "string")
    : [];

  const { count: googleDestinationCount } = await supabaseAdmin
    .from("marketing_destinations")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", barber.tenant_id)
    .eq("provider", "google_business")
    .eq("destination_type", "google_business_location")
    .eq("status", "active");

  const aiStatus = getMarketingAIStatus();

  const socialSource = defaultBarberRow ?? barber;
  const initialSocialLinks: SocialLinks = {
    instagram: (socialSource.instagram_url as string | null | undefined) ?? null,
    facebook: (socialSource.facebook_url as string | null | undefined) ?? null,
    tiktok: (socialSource.tiktok_url as string | null | undefined) ?? null,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Marketing AI</h1>
        <p className="text-frz-ink/60 mt-1">
          Idei și texte de postări create pentru salonul tău.
        </p>
      </div>

      {barberOptions.length === 0 ? (
        <AdminCard className="space-y-3">
          <p className="text-sm text-frz-ink/70">
            Nu există frizeri activi. Marketing AI are nevoie de cel puțin un
            frizer activ (tu sau un invitat) ca să genereze conținut.
          </p>
          {role === "owner" && (
            <AdminButton size="sm" href="/admin/barbers">
              Mergi la Frizeri
            </AdminButton>
          )}
        </AdminCard>
      ) : (
        <>
          {role === "owner" && !actsAsBarber && (
            <p className="text-sm text-frz-ink/50">
              Alege un frizer activ din listă. Linkurile sociale se iau din
              profilul frizerului.
            </p>
          )}
          <MarketingAIClient
            role={role}
            barbers={barberOptions}
            services={serviceOptions}
            defaultBarberId={defaultBarberId}
            demoMode={aiStatus.provider === "template"}
            usage={usage}
            initialSocialLinks={initialSocialLinks}
            initialHistory={initialHistory}
            googleBusinessConnected={(googleDestinationCount ?? 0) > 0}
            tikTokDraft={tikTokDraftReviewAvailable({
              production: isProduction(),
              staging: isStaging(),
              tenantId: barber.tenant_id,
              role,
              userId: session.user.id,
              connectedBy: typeof tikTokConnection?.connected_by === "string"
                ? tikTokConnection.connected_by
                : null,
              status: typeof tikTokConnection?.status === "string" ? tikTokConnection.status : null,
              scopes: tikTokScopes,
              gateEnabled: currentStagingTikTokOwnerAccess(),
              capabilityEnabled: await readTikTokTenantCapability(barber.tenant_id),
            })}
          />
        </>
      )}
    </div>
  );
}
