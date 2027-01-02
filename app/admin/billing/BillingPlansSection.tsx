"use client";

import UpgradeButton from "./UpgradeButton";
import { isPlanDowngrade } from "@/lib/billing/plans";
import { LEGAL_COMPANY } from "@/lib/legal/company";
import Link from "next/link";

type Plan = {
  id: string;
  name: string;
  slug: string;
  price: number;
  max_barbers: number | null;
  max_bookings_per_month: number | null;
};

type Props = {
  plans: Plan[];
  currentPlanId: string | undefined;
  currentPlanSlug: string | undefined;
  isTrial: boolean;
  activeBarbers: number;
  phase1: boolean;
  contractedSms?: boolean;
};

export default function BillingPlansSection({
  plans,
  currentPlanId,
  currentPlanSlug,
  isTrial,
  activeBarbers,
  phase1,
  contractedSms = false,
}: Props) {
  return (
    <div>
      <h2 className="text-xl font-semibold mb-2">Planuri disponibile</h2>
      <p className="text-sm text-frz-ink/60 mb-4">
        Alegi planul → completezi datele de facturare în Stripe → plătești.
        Factura fiscală se emite pe baza datelor din Stripe (export pentru
        contabilitate).
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {plans.map((plan) => {
          const isCurrent = currentPlanId === plan.id;
          const isPaidPlan = plan.slug === "pro" || plan.slug === "pro-plus";
          const canPurchaseDuringTrial = isTrial && isCurrent && isPaidPlan;
          const isLowerPlan =
            !isTrial &&
            !isCurrent &&
            currentPlanSlug &&
            isPlanDowngrade(currentPlanSlug, plan.slug);
          const exceedsBarberLimit =
            plan.max_barbers !== null && activeBarbers > plan.max_barbers;
          const needsBarberReduce =
            !phase1 && isPaidPlan && exceedsBarberLimit && (isTrial || !isCurrent);

          return (
            <div
              key={plan.id}
              className={`rounded-xl border p-6 ${
                isCurrent
                  ? "border-green-500 bg-green-50"
                  : "border-frz-line bg-frz-card"
              }`}
            >
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-semibold">{plan.name}</h3>

                {isCurrent && (
                  <span
                    className={`text-xs px-2 py-1 rounded ${
                      isTrial
                        ? "bg-blue-500 text-white"
                        : "bg-green-500 text-black"
                    }`}
                  >
                    {isTrial ? "TRIAL ACTIV" : "ACTIV"}
                  </span>
                )}
              </div>

              <div className="mt-4">
                <div className="text-3xl font-bold">
                  {plan.slug === "custom"
                    ? "La cerere"
                    : `${plan.price} lei`}
                </div>
                {plan.slug !== "custom" && (
                  <div className="text-frz-ink/60 text-sm">/ lună</div>
                )}
              </div>

              <div className="mt-6 space-y-2 text-sm">
                <div>
                  {plan.max_barbers
                    ? `${plan.max_barbers} frizeri activi`
                    : "Frizeri personalizat"}
                </div>
                <div>
                  {phase1 ? (plan.slug === "pro" ? "Toți frizerii activi și invitațiile în așteptare" : "Invitații în limita locurilor") :
                    plan.slug === "pro" || plan.slug === "free"
                    ? "Fără invitații echipă"
                    : plan.slug === "pro-plus"
                      ? "Invitații în limita locurilor"
                      : plan.slug === "custom"
                        ? "Invitații configurabile"
                        : null}
                </div>
                <div>
                  {plan.max_bookings_per_month
                    ? `${plan.max_bookings_per_month} programări / lună`
                    : "Programări nelimitate"}
                </div>
                <div>
                  {phase1 ? (isCurrent && contractedSms ? "SMS reminder inclus" : "SMS prin achiziție separată, în pregătire") : plan.slug === "free"
                    ? "Fără SMS"
                    : plan.slug === "custom"
                      ? "SMS negociat"
                      : "SMS reminder inclus"}
                </div>
              </div>

              <div className="mt-6">
                {plan.slug === "business" ? (
                  <p className="text-sm text-frz-ink/60">Ofertă provizorie, în validare.</p>
                ) : plan.slug === "custom" ? (
                  <div className="space-y-2">
                    <Link
                      href="/contact"
                      className="block w-full text-center bg-frz-ink text-frz-ink-contrast py-2 rounded"
                    >
                      Contactează-ne
                    </Link>
                    <p className="text-xs text-frz-ink/50 text-center">
                      {LEGAL_COMPANY.phone} · WhatsApp Business
                    </p>
                  </div>
                ) : isLowerPlan ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 rounded bg-frz-fog text-frz-ink/40 cursor-not-allowed"
                    >
                      Plan inferior
                    </button>
                    <p className="text-xs text-frz-ink/50 text-center">
                      Beneficiezi deja de un plan mai mare.
                    </p>
                  </div>
                ) : needsBarberReduce ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 rounded bg-frz-fog text-frz-ink/40 cursor-not-allowed"
                    >
                      Redu frizerii activi
                    </button>
                    <p className="text-xs text-amber-700/90 text-center">
                      Ai {activeBarbers} frizeri activi; acest plan permite{" "}
                      {plan.max_barbers}.{" "}
                      <Link href="/admin/barbers" className="underline">
                        Gestionează frizerii
                      </Link>
                    </p>
                  </div>
                ) : isCurrent && !canPurchaseDuringTrial ? (
                  <button
                    type="button"
                    disabled
                    className={`w-full py-2 rounded ${
                      isTrial
                        ? "bg-blue-500 text-white"
                        : "bg-green-500 text-black"
                    }`}
                  >
                    {isTrial ? "Trial activ" : "Plan activ"}
                  </button>
                ) : plan.slug === "free" ? (
                  <button
                    type="button"
                    disabled
                      className="w-full py-2 rounded bg-frz-fog text-frz-ink/40 cursor-not-allowed"
                    >
                      Plan Free
                  </button>
                ) : isPaidPlan ? (
                  <UpgradeButton
                    planId={plan.id}
                    planName={plan.name}
                    planPrice={plan.price}
                    trialEarlyPurchase={canPurchaseDuringTrial}
                  />
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
