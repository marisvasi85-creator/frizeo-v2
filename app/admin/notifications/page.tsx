import WhatsApp from "./WhatsApp";
import {pilot} from "@/lib/whatsapp/meta";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { updateNotifications } from "./actions";
import FormWithSaveFeedback from "../components/FormWithSaveFeedback";
import { getCurrentPlan } from "@/lib/billing/getCurrentPlan";
import { phase1Enabled } from "@/lib/billing/phase1";
import { resolveEntitlements } from "@/lib/billing/entitlements";

export default async function NotificationsPage() {
  const session = await getAdminSession();
  if (!session?.barber) return null;

  // Setări SMS/email la nivel de salon — doar owner.
  if (session.role !== "owner") {
    redirect("/admin/dashboard");
  }

  const tenantId = session.barber.tenant_id;

  const demo = pilot() && (await supabaseAdmin.from("tenants").select("id").eq("id",tenantId).eq("slug","demo-barber-salon").maybeSingle()).data;
  const connected = demo && (await supabaseAdmin.from("wa_pilot_connections").select("tenant_id").eq("tenant_id",tenantId).maybeSingle()).data;
  const history=demo?(await supabaseAdmin.from("wa_pilot_messages").select("id,created_at,state").eq("tenant_id",tenantId).order("created_at",{ascending:false}).limit(10)).data:null;
  const config = process.env.WHATSAPP_CONFIG_ID ?? "";
  const version = process.env.WHATSAPP_GRAPH_VERSION ?? "";
  const ready = Boolean(config && version && process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_TOKEN_KEY && process.env.WHATSAPP_TEST_PHONE_ID && process.env.WHATSAPP_TEST_WABA_ID);
  const [settingsRes, plan] = await Promise.all([
    supabaseAdmin
      .from("notification_settings")
      .select("*")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    getCurrentPlan(tenantId),
  ]);

  const data = settingsRes.data;
  const phase1 = phase1Enabled();
  const { smsReminder: reminderSmsAllowed, smsExtended: extendedSmsAllowed } =
    resolveEntitlements(plan, phase1);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Notificări</h1>
      {demo && <WhatsApp config={config} version={version} connected={!!connected} ready={ready} />}

      {history && history.length>0 && <section><h2>Ultimele notificări WhatsApp</h2>{history.map(row=><p key={row.id}>{row.created_at} · {row.state}</p>)}</section>}
      <p className="text-sm text-frz-ink/60">
        {phase1
          ? "Email inclus pe toate planurile. Beneficiile SMS din contractele existente rămân valabile."
          : "Email pe toate planurile. SMS reminder pe Pro, Pro+ și trial."}
      </p>

      {!reminderSmsAllowed && (
        <p className="text-sm text-amber-400/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-4 py-3">
          {phase1
            ? "SMS-ul va putea fi cumpărat separat în noua ofertă."
            : "SMS reminder este disponibil pe Pro, Pro+ și în perioada de trial."}
        </p>
      )}

      {reminderSmsAllowed && !extendedSmsAllowed && (
        <p className="text-sm text-frz-ink/55 bg-frz-fog border border-frz-line rounded-lg px-4 py-3">
          Abonamentul tău include SMS pentru remindere. Confirmările, anulările
          și reprogramările se trimit pe email.
        </p>
      )}

      <FormWithSaveFeedback
        action={updateNotifications}
        className="bg-frz-card border border-frz-line rounded-xl p-6 space-y-6"
      >
        <NotificationToggle
          name="booking_email_enabled"
          label="Email confirmare"
          defaultChecked={data?.booking_email_enabled ?? true}
        />

        {extendedSmsAllowed && (
          <NotificationToggle
            name="booking_sms_enabled"
            label="SMS confirmare"
            defaultChecked={data?.booking_sms_enabled ?? false}
          />
        )}

        <NotificationToggle
          name="reminder_email_enabled"
          label="Email reminder"
          defaultChecked={data?.reminder_email_enabled ?? true}
        />

        <NotificationToggle
          name="reminder_sms_enabled"
          label="SMS reminder"
          defaultChecked={data?.reminder_sms_enabled ?? false}
          disabled={!reminderSmsAllowed}
        />

        <NotificationToggle
          name="reschedule_email_enabled"
          label="Email reprogramare"
          defaultChecked={data?.reschedule_email_enabled ?? true}
        />

        {extendedSmsAllowed && (
          <NotificationToggle
            name="reschedule_sms_enabled"
            label="SMS reprogramare"
            defaultChecked={data?.reschedule_sms_enabled ?? false}
          />
        )}

        <NotificationToggle
          name="cancel_email_enabled"
          label="Email anulare"
          defaultChecked={data?.cancel_email_enabled ?? true}
        />

        {extendedSmsAllowed && (
          <NotificationToggle
            name="cancel_sms_enabled"
            label="SMS anulare"
            defaultChecked={data?.cancel_sms_enabled ?? false}
          />
        )}
      </FormWithSaveFeedback>
    </div>
  );
}

function NotificationToggle({
  name,
  label,
  defaultChecked,
  disabled,
}: {
  name: string;
  label: string;
  defaultChecked: boolean;
  disabled?: boolean;
}) {
  return (
    <label
      className={`flex items-center justify-between ${disabled ? "opacity-50" : ""}`}
    >
      <span>{label}</span>

      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        disabled={disabled}
        className="h-5 w-5 disabled:cursor-not-allowed"
      />
    </label>
  );
}
