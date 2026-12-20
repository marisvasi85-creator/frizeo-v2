"use server";

import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { phase3Enabled, transferError } from "@/lib/marketplace/phase3";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { allocateTenantSlug } from "@/lib/tenant/allocateTenantSlug";

function finish(message: string): never {
  redirect(`/admin/professional?message=${encodeURIComponent(message)}`);
}

export async function saveProfessionalProfile(form: FormData) {
  const session = await getAdminSession();
  if (!phase3Enabled() || !session?.barber || !session.tenantId) redirect("/admin/dashboard");
  const bio = String(form.get("bio") ?? "").trim().slice(0, 1000);
  const specialties = String(form.get("specialties") ?? "").split(/[,\n]/)
    .map((item) => item.trim().slice(0, 80)).filter(Boolean).slice(0, 12);
  const portfolio = String(form.get("portfolio") ?? "").split(/\r?\n/)
    .map((item) => item.trim()).filter(Boolean).slice(0, 12);
  if (portfolio.some((item) => {
    try {
      const url = new URL(item);
      return item.length > 1024 || url.protocol !== "https:" || Boolean(url.username || url.password);
    } catch { return true; }
  })) finish("Folosește linkuri HTTPS către fotografiile din portofoliul public.");
  const { data: membership, error } = await supabaseAdmin.from("barbers").update({
    bio,
    profile_public: form.get("profile_public") === "on",
    online_booking_enabled: form.get("online_booking_enabled") === "on",
  }).eq("id", session.barber.id).eq("user_id", session.user.id)
    .eq("tenant_id", session.tenantId).is("professional_ended_at", null).select("professional_id").maybeSingle();
  if (error || !membership?.professional_id) finish("Nu am putut salva profilul.");
  const profile = await supabaseAdmin.from("frizeo3_professionals").update({ specialties, portfolio })
    .eq("id", membership.professional_id).eq("user_id", session.user.id);
  finish(profile.error ? "Nu am putut salva portofoliul și specializările." : "Profil salvat.");
}

export async function setSalonBooking(form: FormData) {
  const session = await getAdminSession();
  if (!phase3Enabled() || session?.role !== "owner" || !session.tenantId) redirect("/admin/dashboard");
  const { error } = await supabaseAdmin.rpc("frizeo3_set_salon_booking", {
    p_user: session.user.id, p_tenant: session.tenantId, p_enabled: form.get("salon_booking_enabled") === "on",
  });
  finish(error ? "Setarea salonului nu a putut fi salvată." : "Setarea salonului a fost salvată.");
}

export async function createProfessionalSalon(form: FormData) {
  const session = await getAdminSession();
  if (!phase3Enabled() || !session?.barber) redirect("/admin/dashboard");
  const salonName = String(form.get("salon_name") ?? "").trim();
  if (salonName.length < 2 || salonName.length > 80 || form.get("confirmed") !== "on") {
    finish("Completează numele salonului și confirmă transferul.");
  }
  const slug = await allocateTenantSlug(salonName);
  const { error } = await supabaseAdmin.rpc("frizeo3_move_professional", {
    p_user: session.user.id, p_verified_email: null, p_invite_token: null, p_salon_name: salonName, p_slug: slug,
  });
  if (error) finish(transferError(error.message));
  redirect("/admin/dashboard");
}
