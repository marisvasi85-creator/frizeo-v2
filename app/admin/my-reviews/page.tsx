import { redirect } from "next/navigation";
import AdminPageHeader from "@/app/admin/components/AdminPageHeader";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { replyToOwnBarberReview, reportOwnBarberReview } from "./actions";
import { phase3Enabled, professionalForUser } from "@/lib/marketplace/phase3";
import { getBarberReviewSummary } from "@/lib/reviews/barberReviews";
import { publicReviewerName } from "@/lib/reviews/displayName";

export default async function MyReviewsPage() {
  const session = await getAdminSession();
  if (!session?.tenantId) redirect("/login");
  if (!session.barber?.id) redirect("/admin/dashboard");

  const marketplace = phase3Enabled();
  const professional = marketplace ? await professionalForUser(session.user.id) : null;
  const query = supabaseAdmin
    .from("barber_reviews")
    .select(marketplace ? "id, rating, comment, author_name, created_at, professional_reply, approved, verification"
      : "id, rating, comment, author_name, created_at")
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(100);
  const scoped = professional ? query.eq("professional_id", professional.id)
    : query.eq("tenant_id", session.tenantId).eq("barber_id", session.barber.id);
  const { data } = await scoped.overrideTypes<Array<{
    id: string; rating: number; comment: string | null; author_name: string; created_at: string;
    professional_reply?: string | null;
  }>, { merge: false }>();
  const rows = data ?? [];
  const summary = marketplace ? await getBarberReviewSummary(session.tenantId, session.barber.id) : null;
  const average = summary ? summary.average : rows.length
    ? rows.reduce((sum, review) => sum + Number(review.rating), 0) / rows.length
    : null;

  return (
    <div className="space-y-6 min-w-0">
      <AdminPageHeader title="Evaluările mele" subtitle={marketplace ? "Recenziile individuale primite în saloanele în care ai lucrat." : "Vezi evaluările primite în acest salon."} />
      <div className="rounded-2xl border border-frz-line bg-frz-card p-5">
        <p className="text-sm text-frz-muted">Evaluări</p>
        <p className="text-3xl font-semibold text-frz-ink">{average == null ? "—" : `★ ${average.toFixed(1)}`}</p>
        <p className="text-sm text-frz-muted">{summary?.count ?? rows.length} evaluări {marketplace ? "publice" : "în total"}</p>
      </div>
      <div className="space-y-3">
        {rows.map((review) => (
          <article key={review.id} className="rounded-2xl border border-frz-line bg-frz-card p-5">
            <div className="flex items-center justify-between gap-4">
              <p className="font-medium text-frz-ink">{marketplace ? publicReviewerName(review.author_name) : review.author_name || "Client"}</p>
              <p className="font-medium text-amber-600">★ {Number(review.rating).toFixed(1)}</p>
            </div>
            {review.comment ? <p className="mt-2 text-sm text-frz-muted">{review.comment}</p> : null}
            <p className="mt-2 text-xs text-frz-muted">{new Date(review.created_at).toLocaleDateString("ro-RO")}</p>
            {marketplace && (
              <form action={replyToOwnBarberReview} className="mt-3 space-y-2">
                <input type="hidden" name="reviewId" value={review.id} />
                <label className="block text-sm">Răspuns public
                  <textarea name="reply" maxLength={1000} defaultValue={review.professional_reply || ""}
                    className="mt-1 block w-full rounded-lg border border-frz-line bg-frz-bg p-2" />
                </label>
                <button className="rounded-lg border border-frz-line px-3 py-2 text-sm">Salvează răspunsul</button>
              </form>
            )}
            <form action={reportOwnBarberReview} className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input type="hidden" name="reviewId" value={review.id} />
              <input name="reason" minLength={3} maxLength={500} required placeholder="Motivul raportării" className="min-w-0 flex-1 rounded-lg border border-frz-line bg-frz-bg px-3 py-2 text-sm" />
              <button className="rounded-lg border border-frz-line px-3 py-2 text-sm text-frz-muted">Raportează abuz</button>
            </form>
          </article>
        ))}
        {!rows.length ? <p className="text-sm text-frz-muted">Nu ai încă evaluări individuale.</p> : null}
      </div>
    </div>
  );
}
