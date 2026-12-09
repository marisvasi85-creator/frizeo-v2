import { redirect } from "next/navigation";
import AdminPageHeader from "@/app/admin/components/AdminPageHeader";
import { canViewSalonReviews } from "@/app/admin/components/adminNav";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { DEFAULT_REVIEW_SETTINGS } from "@/lib/reviews/invitePolicy";
import { listSalonReviewsForAdmin } from "@/lib/reviews/salonReviews";
import {
  countReviewedAfterInvite,
  countSentInvites,
  listInvitesForAdmin,
} from "@/lib/reviews/reviewInvites";
import { getReviewSettings } from "@/lib/reviews/reviewSettings";
import { supabaseAdmin } from "@/lib/supabase/admin";
import SalonReviewsDashboard from "./SalonReviewsDashboard";

export default async function SalonReviewsPage() {
  const session = await getAdminSession();

  if (!session?.tenantId) {
    redirect("/login");
  }

  if (!canViewSalonReviews(session.role)) {
    redirect("/admin/dashboard");
  }

  const [{ ok, summary, visible, hidden }, invites, sentInvites, reviewedAfterInvite, settings, tenant] =
    await Promise.all([
      listSalonReviewsForAdmin(session.tenantId),
      listInvitesForAdmin(session.tenantId),
      countSentInvites(session.tenantId),
      countReviewedAfterInvite(session.tenantId),
      getReviewSettings(session.tenantId),
      supabaseAdmin
        .from("tenants")
        .select("slug")
        .eq("id", session.tenantId)
        .maybeSingle(),
    ]);
  const salonPath =
    typeof tenant.data?.slug === "string" && tenant.data.slug
      ? `/booking/salon/${tenant.data.slug}`
      : null;

  return (
    <div className="space-y-6 min-w-0">
      <AdminPageHeader
        title="Recenzii salon"
        subtitle={
          session.tenantName
            ? `Recenziile clienților pentru ${session.tenantName}. Testimonialele despre Frizeo sunt o pagină separată.`
            : "Recenziile clienților pentru salonul tău."
        }
      />
      {ok ? (
        <SalonReviewsDashboard
          summary={summary}
          visible={visible}
          hidden={hidden}
          invites={invites}
          sentInvites={sentInvites}
          reviewedAfterInvite={reviewedAfterInvite}
          settings={settings ?? DEFAULT_REVIEW_SETTINGS}
          settingsReady={settings != null}
          salonPath={salonPath}
        />
      ) : (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Recenziile nu au putut fi încărcate. Reîncearcă în câteva momente.
        </p>
      )}
    </div>
  );
}
