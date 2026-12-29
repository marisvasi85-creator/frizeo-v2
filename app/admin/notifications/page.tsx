import {demoUpgrade,billingMode,pilotTenant} from "@/lib/whatsapp/onboarding";
import {systemPilot,systemRef} from "@/lib/whatsapp/direct";
import ReviewMessage from "./ReviewMessage";
import {configured} from "@/lib/whatsapp/review";
import WhatsApp from "./WhatsApp";
import {pilot,demoTenant,origin} from "@/lib/whatsapp/meta";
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

  const demo = pilot() && tenantId===demoTenant && (await supabaseAdmin.from("tenants").select("id").eq("id",tenantId).eq("slug","demo-barber-salon").maybeSingle()).data;
  const direct=demo ? systemPilot(origin,tenantId,process.env) : null;
  const enrolled=pilotTenant(origin,tenantId,process.env) && (tenantId!==demoTenant||!!demo);
  const connected = enrolled && (await supabaseAdmin.from("wa_pilot_connections").select("waba,phone_id,enabled,token_box").eq("tenant_id",tenantId).maybeSingle()).data;
  const balance=demo?(await supabaseAdmin.from("frizeo3_credit_lots").select("available").eq("tenant_id",tenantId).eq("wallet","whatsapp").eq("source_ref","qa:demo:wa:v1").is("voided_at",null).maybeSingle()):null;
  const history=enrolled?(await supabaseAdmin.from("wa_pilot_messages").select("id,created_at,state").eq("tenant_id",tenantId).order("created_at",{ascending:false}).limit(10)).data:null;
  // The original signup includes Marketing Messages. Use the Cloud-only configuration
  // solely when replacing Demo's paused test sender on the approved Preview alias.
  const upgrade=demoUpgrade(origin,tenantId,connected||null,process.env);
  const config = upgrade ? "1898139011606242" : process.env.WHATSAPP_CONFIG_ID || "1157732910413065";
  const version = process.env.WHATSAPP_GRAPH_VERSION ?? "";
  const permitted=!!connected && !!billingMode(tenantId,connected,process.env) && process.env.WHATSAPP_SEND_ENABLED==="true";
  const ready = Boolean((upgrade || config==="1157732910413065") && version && process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_TOKEN_KEY);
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
      {demo && (!connected||connected.token_box===systemRef) && configured({origin,token:direct?.token??process.env.WHATSAPP_REVIEW_TOKEN,sender:process.env.WHATSAPP_TEST_PHONE_ID,
        waba:process.env.WHATSAPP_TEST_WABA_ID,recipient:process.env.WHATSAPP_TEST_ALLOWLIST}) &&
        <ReviewMessage suffix={process.env.WHATSAPP_TEST_ALLOWLIST!.slice(-4)} />}
      {enrolled && <WhatsApp upgrade={upgrade} permitted={permitted} active={permitted && !!connected && connected.enabled} direct={!!direct} systemBound={!!connected && connected.token_box===systemRef} config={config} version={version} connected={!!connected} ready={ready} />}

      {enrolled && <p>{demo && <>Credite WhatsApp QA disponibile · {balance?.error?"indisponibil":balance?.data?.available??0}</>}
        {connected && <> · {connected.token_box===systemRef?"Meta Direct QA":"Embedded Signup"} · WABA {connected.waba} · Phone Number ID {connected.phone_id} · {!connected.token_box?"Acces revocat. Deconectează local și reconectează.":connected.enabled && permitted?"Activ":"Oprit"}</>}</p>}
      {history && history.length>0 && <section><h2>Ultimele notificări WhatsApp</h2>{history.map(row=><p key={row.id}>{row.created_at} · {row.state}</p>)}</section>}
      <p className="text-sm text-frz-ink/60">
        {phase1
          ? "Email inclus pe toate planurile. Beneficiile SMS din contractele existente rămân valabile."
          : "Email pe toate planurile. SMS reminder pe Pro, Pro+ și trial."}
      </p>

      {phase1 && !enrolled && <section className="space-y-2 rounded-xl border border-frz-line p-5">
        <h2 className="font-semibold">WhatsApp Business · În pregătire</h2>
        <p>Vei putea conecta numărul principal al salonului prin Meta. Clienții care își dau acordul vor primi confirmări, remindere, anulări și reprogramări de la salon.</p>
        <p className="text-sm text-frz-ink/70">Conectarea și cumpărarea de mesaje sunt momentan oprite. Păstrarea aplicației WhatsApp Business pe același număr va depinde de eligibilitatea stabilită de Meta.</p>
      </section>}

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
