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
  const [{ data: teamReviews }, { data: teamBarbers }] = await Promise.all([
    supabaseAdmin
      .from("barber_reviews")
      .select("barber_id, rating")
      .eq("tenant_id", session.tenantId)
      .eq("active", true),
    supabaseAdmin
      .from("barbers")
      .select("id, display_name")
      .eq("tenant_id", session.tenantId),
  ]);
  const teamStats = (teamBarbers ?? []).map((barber) => {
    const ratings = (teamReviews ?? [])
      .filter((review) => review.barber_id === barber.id)
      .map((review) => Number(review.rating));
    return {
      id: barber.id,
      name: barber.display_name || "Frizer",
      count: ratings.length,
      average: ratings.length
        ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
        : null,
    };
  });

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
      {teamStats.some((item) => item.count > 0) ? (
        <section className="rounded-2xl border border-frz-line bg-frz-card p-5">
          <h2 className="font-semibold text-frz-ink">Evaluări individuale echipă</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {teamStats.filter((item) => item.count > 0).map((item) => (
              <div key={item.id} className="rounded-xl bg-frz-bg p-3">
                <p className="font-medium text-frz-ink">{item.name}</p>
                <p className="text-sm text-amber-600">★ {item.average!.toFixed(1)} · {item.count} evaluări</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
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
