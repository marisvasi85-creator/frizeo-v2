import { phase1Enabled } from "@/lib/billing/phase1";

export default function LegalReviewNote() {
  if (!phase1Enabled()) return null;
  return (
    <p className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
      Text pentru staging Frizeo 3.0, pregătit pentru aprobarea proprietarului și
      validare juridică. Nu este publicat pe producție.
    </p>
  );
}
