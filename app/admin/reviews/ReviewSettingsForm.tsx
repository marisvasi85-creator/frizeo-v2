"use client";

import { AdminLabel, AdminSelect } from "../components/AdminInput";
import FormWithSaveFeedback from "../components/FormWithSaveFeedback";
import { REVIEW_DELAY_MINUTES, type ReviewSettingsSnapshot } from "@/lib/reviews/invitePolicy";
import { saveSalonReviewSettings } from "./settingsActions";

const DELAY_LABELS: Record<(typeof REVIEW_DELAY_MINUTES)[number], string> = {
  30: "30 de minute",
  60: "1 oră",
  120: "2 ore",
  1440: "24 de ore",
};

export default function ReviewSettingsForm({
  settings,
  unavailable,
}: {
  settings: ReviewSettingsSnapshot;
  unavailable?: boolean;
}) {
  if (unavailable) {
    return (
      <section id="recenzii" className="bg-frz-card border border-frz-line rounded-xl p-6">
        <h2 className="text-lg font-semibold">Recenzii</h2>
        <p className="text-sm text-frz-muted mt-2">
          Setările de recenzii nu sunt active încă pe această bază de date.
        </p>
      </section>
    );
  }

  return (
    <FormWithSaveFeedback
      action={saveSalonReviewSettings}
      className="bg-frz-card border border-frz-line rounded-xl p-6 space-y-4"
      saveLabel="Salvează recenziile"
    >
      <div id="recenzii">
        <h2 className="text-lg font-semibold">Recenzii</h2>
        <p className="text-sm text-frz-ink/60 mt-1">
          Solicitările automate pornesc oprite. După activare, emailul pleacă
          doar pentru vizitele care se încheie de acum înainte, nu pentru tot
          istoricul.
        </p>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="auto_requests_enabled"
          defaultChecked={settings.autoRequestsEnabled}
        />
        Trimite automat email după programare
      </label>

      <div>
        <AdminLabel>Interval după încheierea programării</AdminLabel>
        <AdminSelect name="delay_minutes" defaultValue={String(settings.delayMinutes)}>
          {REVIEW_DELAY_MINUTES.map((minutes) => (
            <option key={minutes} value={minutes}>
              {DELAY_LABELS[minutes]}
            </option>
          ))}
        </AdminSelect>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="public_requests_enabled"
          defaultChecked={settings.publicRequestsEnabled}
        />
        Buton „Lasă o recenzie” pe pagina publică
      </label>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="notify_owner_on_review"
          defaultChecked={settings.notifyOwnerOnReview}
        />
        Email către owner și manager la o recenzie nouă
      </label>
    </FormWithSaveFeedback>
  );
}
