import "server-only";
import { createHash } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getReviewSettings } from "@/lib/reviews/reviewSettings";

export function digestReviewToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function authorReviewPath(salon: string, barber?: string) {
  const search = new URLSearchParams({ salon });
  if (barber) search.set("barber", barber);
  return `/review/author?${search}`;
}

export async function authorReviewTarget(salonSlug: string, barberId?: string) {
  if (!salonSlug || salonSlug.length > 200) return null;
  const { data: salon } = await supabaseAdmin.from("tenants").select("id, name, slug").eq("slug", salonSlug).maybeSingle();
  if (!salon || !(await getReviewSettings(salon.id))?.publicRequestsEnabled) return null;
  if (!barberId) return { salon, barber: null };
  const { data: barber } = await supabaseAdmin.from("barbers").select("id, display_name, slug")
    .eq("id", barberId).eq("tenant_id", salon.id).eq("active", true).eq("profile_public", true)
    .is("professional_ended_at", null).maybeSingle();
  return barber ? { salon, barber } : null;
}

export async function authorReviewProof(token: string) {
  if (!/^[\w-]{43}$/.test(token)) return null;
  const { data: proof } = await supabaseAdmin.from("frizeo3_author_review_tokens")
    .select("tenant_id, barber_id, tenants!inner(slug)").eq("digest", digestReviewToken(token))
    .gt("expires_at", new Date().toISOString()).maybeSingle();
  if (!proof) return null;
  const tenant = proof.tenants as unknown as { slug: string };
  return authorReviewTarget(tenant.slug, proof.barber_id ?? undefined);
}
