import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import AdminPageHeader from "@/app/admin/components/AdminPageHeader";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { phase3Enabled, professionalForUser } from "@/lib/marketplace/phase3";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createProfessionalSalon, saveProfessionalProfile, setSalonBooking } from "./actions";

const card = "space-y-4 rounded-2xl border border-frz-line bg-frz-card p-5";
const field = "block w-full rounded-lg border border-frz-line bg-frz-bg p-2";
const button = "rounded-lg bg-frz-ink px-4 py-2 text-frz-ink-contrast";

export default async function ProfessionalPage({ searchParams }: {
  searchParams: Promise<{ message?: string }>;
}) {
  if (!phase3Enabled()) notFound();
  const session = await getAdminSession();
  if (!session?.tenantId) redirect("/login");
  const [profile, salon, params] = await Promise.all([
    professionalForUser(session.user.id),
    supabaseAdmin.from("tenants").select("online_booking_enabled").eq("id", session.tenantId).single(),
    searchParams,
  ]);
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Profil profesional" subtitle="Profilul și evaluările individuale sunt păstrate când schimbi salonul." />
      {params.message && <p role="status">{params.message}</p>}
      {session.barber && profile && (
        <form action={saveProfessionalProfile} className={card}>
          <label className="block">Biografie<textarea className={field} name="bio" maxLength={1000} defaultValue={profile.bio || ""} /></label>
          <label className="block">Specializări, separate prin virgulă<input className={field} name="specialties" maxLength={1000}
            defaultValue={profile.specialties.join(", ")} /></label>
          <label className="block">Linkuri HTTPS către fotografiile din portofoliu, câte unul pe rând
            <textarea className={field} name="portfolio" maxLength={12300}
              defaultValue={profile.portfolio.join("\n")} rows={4} /></label>
          <label className="block"><input type="checkbox" name="profile_public" defaultChecked={session.barber.profile_public === true} /> Afișează profilul pe pagina salonului și în director</label>
          <label className="block"><input type="checkbox" name="online_booking_enabled" defaultChecked={session.barber.online_booking_enabled === true} /> Acceptă programări online</label>
          <p className="text-sm"><Link href="/admin/profile" className="underline">Actualizează fotografia</Link></p>
          <button className={button}>Salvează profilul</button>
        </form>
      )}
      {session.role === "owner" && (
        <form action={setSalonBooking} className={card}>
          <h2 className="font-semibold">Programări online ale salonului</h2>
          <label className="block"><input type="checkbox" name="salon_booking_enabled" defaultChecked={salon.data?.online_booking_enabled === true} /> Salonul acceptă programări online</label>
          <button className={button}>Salvează setarea</button>
        </form>
      )}
      {session.barber && session.role !== "owner" && (
        <form action={createProfessionalSalon} className={card}>
          <h2 className="font-semibold">Deschide propriul salon</h2>
          <label className="block">Numele salonului<input className={field} name="salon_name" minLength={2} maxLength={80} required /></label>
          <label className="block"><input type="checkbox" name="confirmed" required /> Confirm încheierea afilierii curente. Programările și datele comerciale rămân la salonul de origine.</label>
          <button className={button}>Creează salonul și transferă profilul</button>
        </form>
      )}
    </div>
  );
}
