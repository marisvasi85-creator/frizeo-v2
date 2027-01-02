import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Sidebar from "./components/Sidebar";
import MobileNav from "./components/MobileNav";
import FloatingAssistant from "./components/FloatingAssistant";
import InstallAppPrompt from "@/app/components/pwa/InstallAppPrompt";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { sessionActsAsBarber } from "./components/adminNav";
import {
  isAssistantLlmConfigured,
  isFrizeoAssistantEnabled,
} from "@/lib/assistant/config";
import { isPlatformAssistantEnabled } from "@/lib/platform-assistant/config";
import { isPlatformCreatorEmail } from "@/lib/auth/requirePlatformCreator";
import { isPlatformAdminEmail } from "@/lib/auth/requirePlatformAdmin";
import { isMarketingTestimonialsEnabled } from "@/lib/marketing-testimonials/config";
import { pwaManifestHref } from "@/lib/pwa/manifestContent";
import { SITE_NAME } from "@/lib/site/metadata";
import { phase3Enabled } from "@/lib/marketplace/phase3";
import { getPremiumAccess, phase4Enabled } from "@/lib/billing/premium";
import { connectEnabled } from "@/lib/payments/testMode";
import { isIsolatedStaging } from "@/lib/billing/phase1";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  manifest: pwaManifestHref({
    startUrl: "/admin/dashboard",
    variant: "admin",
  }),
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "default",
  },
  icons: {
    apple: "/apple-icon",
    icon: [{ url: "/pwa-icon-192", sizes: "192x192", type: "image/png" }],
  },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) {
    redirect("/login");
  }

  if (!session.role) {
    redirect("/login?error=access");
  }

  const actsAsBarber = sessionActsAsBarber(session);
  const assistantEnabled = isFrizeoAssistantEnabled();
  const assistantAllowed = session.tenantId && assistantEnabled
    ? (await getPremiumAccess(session.tenantId, "assistant_ai")).allowed : false;
  const platformAssistantEnabled =
    isPlatformAssistantEnabled() &&
    isPlatformCreatorEmail(session.user.email);
  const platformTestimonialsEnabled =
    isMarketingTestimonialsEnabled() &&
    isPlatformCreatorEmail(session.user.email);
  const platformReviewReportsEnabled = isPlatformCreatorEmail(session.user.email);
  const frizeoEmailEnabled = isPlatformAdminEmail(session.user.email);
  const accountDeletionsEnabled = isPlatformCreatorEmail(session.user.email);
  const accountingEnabled = isPlatformCreatorEmail(session.user.email);
  const billingRefundsEnabled = accountDeletionsEnabled;
  const integrationLabEnabled = accountDeletionsEnabled && isIsolatedStaging();

  return (
    <div className="frz-admin flex min-h-screen min-w-0 max-w-[100vw] overflow-x-clip bg-frz-fog text-frz-ink">
      <Sidebar
        role={session.role}
        actsAsBarber={actsAsBarber}
        assistantEnabled={assistantEnabled}
        platformAssistantEnabled={platformAssistantEnabled}
        platformTestimonialsEnabled={platformTestimonialsEnabled}
        platformReviewReportsEnabled={platformReviewReportsEnabled}
        frizeoEmailEnabled={frizeoEmailEnabled}
        accountDeletionsEnabled={accountDeletionsEnabled}
        accountingEnabled={accountingEnabled}
        billingRefundsEnabled={billingRefundsEnabled}
        integrationLabEnabled={integrationLabEnabled}
        marketplaceEnabled={phase3Enabled()}
        premiumSuiteEnabled={phase4Enabled()}
        premiumCostsEnabled={accountDeletionsEnabled}
        paymentsEnabled={connectEnabled()}
      />

      <main className="flex-1 min-w-0 p-6 md:p-10 pb-20 md:pb-10 bg-frz-fog">
        {children}
      </main>

      <MobileNav
        role={session.role}
        actsAsBarber={actsAsBarber}
        assistantEnabled={assistantEnabled}
        platformAssistantEnabled={platformAssistantEnabled}
        platformTestimonialsEnabled={platformTestimonialsEnabled}
        platformReviewReportsEnabled={platformReviewReportsEnabled}
        frizeoEmailEnabled={frizeoEmailEnabled}
        accountDeletionsEnabled={accountDeletionsEnabled}
        accountingEnabled={accountingEnabled}
        billingRefundsEnabled={billingRefundsEnabled}
        integrationLabEnabled={integrationLabEnabled}
        marketplaceEnabled={phase3Enabled()}
        premiumSuiteEnabled={phase4Enabled()}
        premiumCostsEnabled={accountDeletionsEnabled}
        paymentsEnabled={connectEnabled()}
      />
      {assistantEnabled && assistantAllowed && (
        <FloatingAssistant
          configured={isAssistantLlmConfigured()}
          displayName={session.barber?.display_name || ""}
        />
      )}
      <InstallAppPrompt variant="admin" />
    </div>
  );
}
