import "server-only";
import { isIsolatedStaging } from "@/lib/billing/phase1";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { publicBookingPath, stableBookingPath } from "@/lib/booking/publicBookingPath";

export function phase3Enabled() {
  return isIsolatedStaging() && process.env.FRIZEO_3_MARKETPLACE !== "false";
}

export async function onlineBookingAvailable(barberId: string) {
  if (!phase3Enabled()) return true;
  const { data } = await supabaseAdmin.from("barbers")
    .select("online_booking_enabled, tenants!inner(online_booking_enabled)")
    .eq("id", barberId).eq("active", true).is("professional_ended_at", null).maybeSingle();
  const salon = data?.tenants as unknown as { online_booking_enabled?: boolean } | null;
  return data?.online_booking_enabled === true && salon?.online_booking_enabled === true;
}

export async function transferredProfilePath(id: string) {
  if (!phase3Enabled()) return null;
  const { data: old } = await supabaseAdmin.from("barbers").select("professional_id")
    .eq("id", id).not("professional_ended_at", "is", null).maybeSingle();
  if (!old?.professional_id) return null;
  const { data: current } = await supabaseAdmin.from("barbers").select("id, slug, tenants!inner(slug)")
    .eq("professional_id", old.professional_id).eq("active", true).eq("profile_public", true)
    .is("professional_ended_at", null).maybeSingle();
  if (!current) return null;
  const salon = current.tenants as unknown as { slug: string | null };
  return salon.slug && current.slug
    ? publicBookingPath(salon.slug, current.slug)
    : stableBookingPath(current.id);
}

export async function professionalForUser(userId: string) {
  const { data } = await supabaseAdmin.from("frizeo3_professionals")
    .select("id, photo_url, bio, specialties, portfolio").eq("user_id", userId).maybeSingle();
  return data;
}

export function transferError(message?: string) {
  if (message?.includes("future_bookings_must_be_resolved")) {
    return "Reatribuie sau anulează programările viitoare din salonul de origine înainte de transfer.";
  }
  if (message?.includes("existing_owner_must_transfer_ownership")) {
    return "Transmite mai întâi proprietatea salonului unui membru al echipei din setările contului.";
  }
  if (message?.includes("BARBER_LIMIT_EXCEEDED")) return "Salonul de destinație nu mai are locuri disponibile.";
  if (message?.includes("destination_invites_disabled")) return "Invitațiile nu sunt disponibile pe planul salonului de destinație.";
  if (message?.includes("already_in_destination")) return "Contul este deja asociat salonului de destinație.";
  if (message?.includes("invalid_professional_invitation")) return "Folosește contul cu adresa confirmată din invitație. Verifică dacă linkul mai este valabil.";
  return "Transferul nu a putut fi efectuat.";
}
