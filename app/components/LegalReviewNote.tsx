import { isIsolatedStaging, phase1Enabled } from "@/lib/billing/phase1";

export default function LegalReviewNote() {
  if (!phase1Enabled()) return null;
  return (
    <p className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
      {isIsolatedStaging()
        ? "Text publicat pe staging după aprobarea proprietarului. Descrie implementarea actuală. Nu este o declarație de conformitate juridică integrală și nu este publicat pe producție."
        : "Text pregătit pentru producție. Descrie implementarea Noului Frizeo. Nu este o declarație de conformitate juridică integrală."}
    </p>
  );
}
